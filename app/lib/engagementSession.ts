import "server-only";
import {createClient} from "@supabase/supabase-js";
import {ownerSession} from "./ownerSession";
export function engagementPreview(){return process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="preview/user-engagement-v1"}
export function engagementDb(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(url!=="https://nhqzdmivnfxjkokxqxqf.supabase.co"||!key)return null;
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function engagementOwner(req:Request){
 if(!engagementPreview())return ownerSession(req);
 const db=engagementDb(),token=req.headers.get("authorization");
 if(!db||!token?.startsWith("Bearer "))return null;
 const {data,error}=await db.auth.getUser(token.slice(7));
 if(error||!data.user?.email_confirmed_at||data.user.is_anonymous)return null;
 const admins=await db.from("gl_ai_access").select("user_id").eq("admin",true).eq("blocked",false).limit(2);
 if(admins.error||admins.data?.length!==1||admins.data[0].user_id!==data.user.id)return null;
 return {db,user:data.user};
}
export function torontoDay(date:Date|string=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Toronto",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(date))}
