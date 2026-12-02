import {createClient} from "@supabase/supabase-js";
import {makeSharedWorkout,TOKEN_RE,validDate} from "../../lib/sharedWorkout";
import {HIGHLIGHT_BUCKET,highlightPath,verifiedHighlight,storedHighlight} from "../../lib/sharedHighlight";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}});
export async function POST(request:Request){
 let body;try{const text=await request.text();if(text.length>350000)return reply({error:"Workout is too large to share."},413);body=JSON.parse(text);}catch{return reply({error:"Invalid request."},400);}
 if(!body||typeof body!=="object")return reply({error:"Invalid request."},400);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)return reply({error:"Sharing temporarily unavailable."},503);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 if(body.action==="view"){
  if(typeof body.token!=="string"||!TOKEN_RE.test(body.token))return reply({error:"This workout link is unavailable."},404);
  const {data,error}=await db.from("shared_workout_links").select("snapshot,owner_id,source_date,source_entry").eq("token",body.token).maybeSingle();
  if(error)return reply({error:"Unable to load workout. Please try again."},503);if(!data)return reply({error:"This workout link is unavailable or has been revoked."},404);
  const snapshot=makeSharedWorkout(data.snapshot);const highlight=storedHighlight(data.snapshot?.highlight,data.owner_id,data.source_date,data.source_entry);return snapshot?reply({snapshot,highlightKind:highlight?.kind??null}):reply({error:"Workout unavailable."},404);
 }
 const bearer=request.headers.get("authorization");if(!bearer?.startsWith("Bearer "))return reply({error:"Sign in to manage links."},401);
 const {data:{user},error:authError}=await db.auth.getUser(bearer.slice(7));if(authError||!user?.email_confirmed_at)return reply({error:"Sign in with a verified account."},401);
 if(body.action==="create"){
  const snapshot=makeSharedWorkout(body.snapshot,body.includeNotes===true,body.includeWeights===true);
  if(!snapshot||!validDate(body.sourceDate)||snapshot.date!==body.sourceDate||typeof body.sourceEntry!=="string"||!body.sourceEntry.trim()||body.sourceEntry.length>180||(snapshot.mode==="plain"&&body.includeNotes!==true))return reply({error:"Review the workout and sharing options."},400);
  if(JSON.stringify(snapshot).length>150000)return reply({error:"Workout is too large to share."},413);
  const {count,error:countError}=await db.from("shared_workout_links").select("token",{count:"exact",head:true}).eq("owner_id",user.id);if(countError)return reply({error:"Unable to create link."},503);if((count??0)>=200)return reply({error:"You have 200 active links. Revoke an older link first."},429);
  let highlight=null;
  if(body.highlight!==undefined&&body.highlight!==null){const requested=highlightPath(body.highlight,user.id,body.sourceDate,body.sourceEntry);if(!requested)return reply({error:"Only the attached workout photo or video can be shared."},400);const folder=user.id+"/"+body.sourceDate,name=requested.path.slice(folder.length+1);const {data:objects,error:storageError}=await db.storage.from(HIGHLIGHT_BUCKET).list(folder,{search:name,limit:100});if(storageError)return reply({error:"Could not check workout media. Try again or uncheck the highlight."},503);const object=objects?.find(o=>o.name===name);highlight=verifiedHighlight(requested,user.id,body.sourceDate,body.sourceEntry,object?.metadata);if(!highlight)return reply({error:"Workout media is unavailable. Uncheck the highlight to share without it."},400);}
  const {data,error}=await db.from("shared_workout_links").insert({owner_id:user.id,source_date:body.sourceDate,source_entry:body.sourceEntry,snapshot:{...snapshot,...(highlight?{highlight}:{})}}).select("token").single();
  return error||!data?reply({error:"Unable to create link."},503):reply({token:data.token},201);
 }
 if(body.action==="list"){
  const {data,error}=await db.from("shared_workout_links").select("token,source_date,source_entry,created_at,snapshot").eq("owner_id",user.id).order("created_at",{ascending:false}).limit(200);
  return error?reply({error:"Unable to load your links."},503):reply({links:(data||[]).map(r=>({token:r.token,date:r.source_date,title:String(r.snapshot?.title||"Workout"),createdAt:r.created_at}))});
 }
 if(body.action==="revoke"){
  if(typeof body.token!=="string"||!TOKEN_RE.test(body.token))return reply({error:"Invalid link."},400);
  const {error}=await db.from("shared_workout_links").delete().eq("owner_id",user.id).eq("token",body.token);
  return error?reply({error:"Unable to revoke link."},503):reply({ok:true});
 }
 return reply({error:"Invalid action."},400);
}
