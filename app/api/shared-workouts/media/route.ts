import {createClient} from "@supabase/supabase-js";
import {TOKEN_RE} from "../../../lib/sharedWorkout";
import {HIGHLIGHT_BUCKET,storedHighlight,normalizeEtag,validMediaRange} from "../../../lib/sharedHighlight";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const unavailable=(status=404)=>new Response(null,{status,headers});
export async function GET(request:Request){
 const token=new URL(request.url).searchParams.get("token");if(!token||!TOKEN_RE.test(token))return unavailable();
 const range=request.headers.get("range");if(!validMediaRange(range))return unavailable(416);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)return unavailable(503);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data,error}=await db.from("shared_workout_links").select("snapshot,owner_id,source_date,source_entry").eq("token",token).maybeSingle();
  if(error)return unavailable(503);if(!data)return unavailable();
  const h=storedHighlight(data.snapshot?.highlight,data.owner_id,data.source_date,data.source_entry);if(!h)return unavailable();
  // Read from the original private bucket, not a public or journal bucket. Never return a storage URL.
  const objectUrl=url.replace(/\/$/,"")+"/storage/v1/object/authenticated/"+HIGHLIGHT_BUCKET+"/"+h.path.split("/").map(encodeURIComponent).join("/");
  const upstream=await fetch(objectUrl,{headers:{Authorization:"Bearer "+key,apikey:key,...(range?{Range:range}:{})},cache:"no-store",redirect:"error",signal:request.signal});
  if(upstream.status===416){await upstream.body?.cancel();return new Response(null,{status:416,headers:{...headers,"Content-Range":"bytes */"+h.size}});}
  // The object path is reused on replacement. Require the exact shared version.
  if(![200,206].includes(upstream.status)||normalizeEtag(upstream.headers.get("etag"))!==h.etag||upstream.headers.get("content-type")?.split(";")[0].trim()!==h.mime){await upstream.body?.cancel();return unavailable();}
  const out=new Headers({...headers,"Content-Type":h.mime,"Content-Disposition":"inline","Accept-Ranges":"bytes"});
  for(const k of ["content-length","content-range"]){const v=upstream.headers.get(k);if(v)out.set(k,v);}
  return new Response(upstream.body,{status:upstream.status,headers:out});
 }catch{return unavailable(503);}
}
