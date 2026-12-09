import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
export async function sendClosureOwnerEmail(db:SupabaseClient,userId:string){
 if(process.env.VERCEL_ENV!=="production")return false;
 const owner=process.env.GYMLOG_OWNER_ID,key=process.env.RESEND_API_KEY,from=process.env.RESEND_FROM_EMAIL;
 if(!owner||!key||!from)return false;
 const row=await db.from("gl_account_closures").select("user_id,requested_at,deleted_at,billing_stopped_at,account_kind,owner_email_status,owner_email_attempt_at").eq("user_id",userId).maybeSingle();
 if(row.error||!row.data?.deleted_at||!row.data.billing_stopped_at)return false;
 if(row.data.owner_email_status==="sent")return true;
 const now=new Date(),first=row.data.owner_email_attempt_at;
 // Resend deduplicates an idempotency key for 24h. Never retry an uncertain
 // delivery outside that window automatically.
 if(first&&now.getTime()-Date.parse(first)>23*3600000){await db.from("gl_account_closures").update({owner_email_status:"review"}).eq("user_id",userId).neq("owner_email_status","sent");return false;}
 if(row.data.owner_email_status==="sending"&&first&&now.getTime()-Date.parse(first)<120000)return false;
 const claim=await db.from("gl_account_closures").update({owner_email_status:"sending",owner_email_attempt_at:first||now.toISOString()}).eq("user_id",userId).eq("owner_email_status",row.data.owner_email_status||"pending").select("user_id").maybeSingle();
 if(claim.error||!claim.data)return false;
 try{
 const {data,error}=await db.auth.admin.getUserById(owner);
 if(error||!data.user?.email||!data.user.email_confirmed_at)throw Error("Owner recipient unavailable");
 const access=await db.from("gl_ai_access").select("admin,blocked").eq("user_id",owner).maybeSingle();if(access.error||!access.data?.admin||access.data.blocked)throw Error("Owner not authorized");
 const evidence=await db.from("gl_account_closure_subscriptions").select("plan_kind,status").eq("user_id",userId);
 if(evidence.error||evidence.data.some(x=>!["canceled","incomplete_expired"].includes(x.status)))throw Error("Closure evidence requires review");
 const timestamp=new Date(row.data.deleted_at).toLocaleString("en-CA",{timeZone:"America/Toronto",dateStyle:"long",timeStyle:"short"});
 const labels:Record<string,string>={pro:"Individual Pro",pro_plus:"Individual Pro+",trainer:"Trainer membership",trainer_ai:"Trainer AI"};
 const plans=evidence.data.length?evidence.data.map(x=>(labels[x.plan_kind]||"Gym Log plan")+": "+x.status).join("\n"):"No associated subscriptions found during closure.";
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"gl-account-closure-"+userId},body:JSON.stringify({from,to:[data.user.email],subject:"Gym Log: confirmed account deletion",text:"A "+(row.data.account_kind==="trainer"?"trainer":"individual")+" account was permanently deleted.\n\nAccount ID: "+userId+"\nDeleted: "+timestamp+" (Toronto)\nBilling cancellation verified before deletion.\n"+plans+"\n\nReview: https://www.gymlogapp.com/owner"}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Email provider rejected request");
 const result=await response.json();if(typeof result.id!=="string")throw Error("Email acknowledgement unavailable");
 const saved=await db.from("gl_account_closures").update({owner_email_status:"sent",owner_email_sent_at:new Date().toISOString(),owner_email_message_id:result.id}).eq("user_id",userId);
 return !saved.error;
 }catch{await db.from("gl_account_closures").update({owner_email_status:"failed"}).eq("user_id",userId).eq("owner_email_status","sending");return false;}
}
