import "server-only";
import {createClient} from "@supabase/supabase-js";
export function ownerEnvironment(){
 if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="preview/ai-builder-v1"&&process.env.GYMLOG_AI_TEST_ENABLED==="true"&&process.env.GYMLOG_AI_TEST_OWNER_ID)return "preview" as const;
 if(process.env.VERCEL_ENV==="production"&&process.env.GYMLOG_OWNER_DASHBOARD_ENABLED==="true"&&process.env.GYMLOG_OWNER_ID)return "production" as const;
 return null;
}
export async function ownerSession(req:Request){
 const environment=ownerEnvironment(),url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const owner=environment==="production"?process.env.GYMLOG_OWNER_ID:process.env.GYMLOG_AI_TEST_OWNER_ID;
 const bearer=req.headers.get("authorization");
 if(!environment||!owner||url!=="https://nhqzdmivnfxjkokxqxqf.supabase.co"||!key||!bearer?.startsWith("Bearer "))return null;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await db.auth.getUser(bearer.slice(7));
 if(error||!data.user?.email_confirmed_at||data.user.id!==owner)return null;
 const {data:access,error:ae}=await db.from("gl_ai_access").select("admin,blocked").eq("user_id",owner).maybeSingle();
 if(ae||!access?.admin||access.blocked)return null;
 return {db,user:data.user,access,environment};
}
