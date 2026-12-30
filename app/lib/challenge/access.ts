import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {ownerSession} from '../ownerSession';
// No production user or notification worker can enter before explicit activation.
export function challengeMode(){if(process.env.VERCEL_ENV==='production'&&process.env.GYMLOG_CHALLENGE_ENABLED==='true')return 'live';if(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='preview/daily-challenge')return 'preview';return null;}
export async function challengeSession(req:Request,ownerOnly=false){
 const mode=challengeMode(),url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!mode||!url||!key)return null;
 if(mode==='live'&&ownerOnly)return await ownerSession(req);
 const bearer=req.headers.get('authorization');if(!bearer?.startsWith('Bearer '))return null;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await db.auth.getUser(bearer.slice(7));if(error||!user?.email_confirmed_at||user.is_anonymous)return null;
 if(mode==='preview'){
  const owner=process.env.GYMLOG_CHALLENGE_PREVIEW_OWNER_ID||process.env.GYMLOG_AI_TEST_OWNER_ID||process.env.GYMLOG_OWNER_ID;
  if(!owner||user.id!==owner)return null;
  const {data:access,error}=await db.from('gl_ai_access').select('admin,blocked').eq('user_id',user.id).maybeSingle();if(error||!access?.admin||access.blocked)return null;
 }
 return {db,user};
}
export const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
