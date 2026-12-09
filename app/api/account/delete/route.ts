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

  // Remove only this authenticated user's folder, including nested workout media.
  // Storage objects must be removed through the Storage API, not direct SQL.
  for (const bucket of ["fitness-journal-photos","fitness-journal-videos","workout-images","workout-media"]) {
    try{
      const storage=admin.storage.from(bucket),folders=[user.id],paths:string[]=[];
      for(let n=0;n<folders.length;n++){
        if(n>=1000||folders[n].split("/").length>16)throw Error("Media folder review required");
        for(let offset=0;;offset+=100){
          const {data:items,error}=await storage.list(folders[n],{limit:100,offset,sortBy:{column:"name",order:"asc"}});
          if(error)throw error;
          for(const item of items||[]){
            if(!item.name||item.name==="."||item.name===".."||item.name.includes("/"))throw Error("Invalid media path");
            const path=folders[n]+"/"+item.name;
            if(item.id)paths.push(path);else folders.push(path);
          }
          if(paths.length+folders.length>20000)throw Error("Media count needs review");
          if(!items||items.length<100)break;
        }
      }
      for(let i=0;i<paths.length;i+=100){const {error}=await storage.remove(paths.slice(i,i+100));if(error)throw error;}
      const {data:remaining,error}=await storage.list(user.id,{limit:1});if(error||remaining?.length)throw Error("Media deletion could not be verified");
    }catch{return NextResponse.json({error:"Could not remove account media. Billing is stopped; retry account deletion or contact support."},{status:503});}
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

  // Billing evidence lives in the closure audit; remove the obsolete app membership row.
  const membership=await admin.from("subscriptions").delete().eq("user_id",user.id);
  if(membership.error)return NextResponse.json({error:"Could not remove the old membership record. Billing is stopped; retry deletion."},{status:503});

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
