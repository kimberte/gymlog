import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {closureStripe,stopAccountBilling} from "../../../lib/accountBillingClosure";
import {sendClosureOwnerEmail} from "../../../lib/closureOwnerEmail";
export const runtime="nodejs";export const maxDuration=60;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Server not configured (missing env vars)." },
      { status: 500 }
    );
  }

  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length) : "";

  if (!token) {
    return NextResponse.json({ error: "Missing auth token." }, { status: 401 });
  }

  // Client used only to validate the user token
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser();
  const user = userData?.user;

  if (userErr || !user) {
    return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  }

  const body=await req.json().catch(()=>null);
  if(body?.confirm!=="DELETE")return NextResponse.json({error:"Type DELETE to confirm account closure."},{status:400});

  // Admin client (service role) used to delete data + auth user
  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // Retain a durable marker even if billing or data removal needs a retry.
  const trainer=await admin.from("trainer_profiles").select("user_id").eq("user_id",user.id).maybeSingle();
  if(trainer.error)return NextResponse.json({error:"Could not verify account type."},{status:503});
  const marker=await admin.from("gl_account_closures").upsert({user_id:user.id,account_kind:trainer.data?"trainer":"individual",owner_email_status:"pending"},{onConflict:"user_id",ignoreDuplicates:true});
  if(marker.error)return NextResponse.json({error:"Could not start account closure. No data deleted."},{status:503});
  const attempt=await admin.from("gl_account_closures").update({last_attempt_at:new Date().toISOString(),last_failure:"billing_pending",billing_stopped_at:null}).eq("user_id",user.id);
  if(attempt.error)return NextResponse.json({error:"Could not record closure attempt."},{status:503});
  try{
    await stopAccountBilling(admin,closureStripe(),user,"all",true);
    const stopped=await admin.from("gl_account_closures").update({billing_stopped_at:new Date().toISOString(),last_failure:"deletion_pending"}).eq("user_id",user.id);
    if(stopped.error)throw stopped.error;
  }catch{await admin.from("gl_account_closures").update({last_failure:"billing_verification_failed"}).eq("user_id",user.id);return NextResponse.json({error:"Could not verify all billing has stopped. Your account is retained. Retry or contact info@gymlogapp.com."},{status:503});}

  // Remove owner-only journal files via the Storage API before deleting Auth.
  for (const bucket of ["fitness-journal-photos","fitness-journal-videos"]) {
    const {data:files,error:listError}=await admin.storage.from(bucket).list(user.id,{limit:1000});
    if(listError)return NextResponse.json({error:"Could not list private journal media. Account not deleted."},{status:500});
    const paths=(files||[]).filter(f=>f.id).map(f=>user.id+"/"+f.name);
    for(let i=0;i<paths.length;i+=100){const {error:removeError}=await admin.storage.from(bucket).remove(paths.slice(i,i+100));if(removeError)return NextResponse.json({error:"Could not remove private journal media. Account not deleted."},{status:500});}
  }

  // 1) Delete app data (your single server backup)
  // Adjust table/column names if yours differ:
  // - table: workout_backups
  // - column: user_id (uuid)
  try {
    const { error: delBackupErr } = await admin
      .from("workout_backups")
      .delete()
      .eq("user_id", user.id);

    // If table doesn't exist yet, don't block deletion of auth user.
    // Supabase error for missing table typically includes "relation ... does not exist".
    if (delBackupErr && !String(delBackupErr.message).includes("does not exist")) {
      return NextResponse.json(
        { error: `Failed deleting backups: ${delBackupErr.message}` },
        { status: 500 }
      );
    }
  } catch (e: any) {
    // Ignore only if it's "does not exist" style error
    const msg = String(e?.message || e);
    if (!msg.includes("does not exist")) {
      return NextResponse.json(
        { error: "Failed deleting backups." },
        { status: 500 }
      );
    }
  }

  // 2) Delete auth user
  const { error: delUserErr } = await admin.auth.admin.deleteUser(user.id);
  if (delUserErr) {
    return NextResponse.json(
      { error: `Failed deleting user: ${delUserErr.message}` },
      { status: 500 }
    );
  }

  const completed=await admin.from("gl_account_closures").update({deleted_at:new Date().toISOString(),last_failure:null}).eq("user_id",user.id);
  if(completed.error){console.error("Closure final audit update failed",user.id);return NextResponse.json({ok:true,billingStopped:true,auditPending:true});}
  try{await sendClosureOwnerEmail(admin,user.id);}catch{console.error("Closure owner notification failed",user.id);}
  return NextResponse.json({ ok: true, billingStopped:true });
}
