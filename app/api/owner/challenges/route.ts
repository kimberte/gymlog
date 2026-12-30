import {challengeSession,reply} from '../../../lib/challenge/access';
import {addDays,dateKey,draftSchedule,editableFrom,isDraft,validDay,type Draft} from '../../../lib/challenge/schedule';
export const dynamic='force-dynamic';
const table='gl_challenge_schedule';
export async function GET(req:Request){try{const session=await challengeSession(req,true);if(!session)return reply({error:'Owner access required.'},403);const {db}=session;
 const editable=editableFrom(),today=dateKey(new Date(),'UTC').day;
 const [plans,metrics,profiles]=await Promise.all([db.from(table).select('*').gte('day',addDays(today,-30)).lte('day',addDays(editable,179)).order('day'),db.rpc('gl_challenge_metrics',{p_from:addDays(today,-30),p_to:today}),db.from('gl_challenge_profiles').select('user_id',{count:'exact',head:true})]);
 if(plans.error||metrics.error||profiles.error)throw Error('Read unavailable.');return reply({plans:plans.data,metrics:metrics.data,participants:profiles.count,editable});
 }catch{return reply({error:'Challenge database not configured or unavailable.'},503);}}
export async function POST(req:Request){try{const session=await challengeSession(req,true);if(!session)return reply({error:'Owner access required.'},403);const {db}=session;
 const raw=await req.text();if(raw.length>120000)return reply({error:'Request too large.'},413);let body;try{body=JSON.parse(raw);}catch{return reply({error:'Invalid request.'},400);}const editable=editableFrom(),latest=addDays(editable,179);
 if(body?.action==='generate'){
  if(!validDay(body.start)||body.start<editable||!Number.isInteger(body.count)||body.count<1||body.count>90||addDays(body.start,body.count-1)>latest)return reply({error:'Choose a future range of 1–90 days within the schedule horizon.'},400);
  const rows=draftSchedule(body.start,body.count);if(!rows.every(isDraft))return reply({error:'Generated schedule did not pass validation.'},400);
  const {data,error}=await db.from(table).upsert(rows,{onConflict:'day',ignoreDuplicates:true}).select('day');if(error)throw error;return reply({message:`Created ${data?.length??0} draft days; existing dates left intact.`});
 }
 if(body?.action==='save'){
  const d:Draft=body.plan;if(!isDraft(d)||d.day<editable||d.day>latest)return reply({error:'A future date, title and five distinct compatible activities are required.'},400);
  const values={title:d.title.trim(),families:d.families,status:'draft',approved_at:null,updated_at:new Date().toISOString()};
  if(d.revision===undefined){const {error}=await db.from(table).insert({...values,day:d.day});if(error?.code==='23505')return reply({error:'This date already exists. Reload.'},409);if(error)throw error;}
  else {if(!Number.isInteger(d.revision)||d.revision<0)return reply({error:'Invalid revision.'},400);const {data,error}=await db.from(table).update({...values,revision:d.revision+1}).eq('day',d.day).eq('revision',d.revision).select('day').maybeSingle();if(error)throw error;if(!data)return reply({error:'Date changed. Reload before editing.'},409);}
  return reply({message:'Draft saved. Review and approve to release.'});
 }
 if(body?.action==='approve'||body?.action==='unapprove'){
  if(!Array.isArray(body.rows)||body.rows.length<1||body.rows.length>90||body.rows.some((x:{day:unknown;revision:unknown})=>!validDay(x.day)||x.day<editable||x.day>latest||!Number.isInteger(x.revision)))return reply({error:'Select up to 90 future dates.'},400);
  const dates=body.rows.map((x:{day:string})=>x.day);const {data,error}=await db.from(table).select('*').in('day',dates);if(error)throw error;
  let changed=0,skipped=0;const status=body.action==='approve'?'approved':'draft';
  for(const d of data??[]){const expected=body.rows.find((x:{day:string})=>x.day===d.day);if(!expected||typeof d.revision!=='number'||d.revision!==expected.revision||!isDraft(d)||d.status===status){skipped++;continue;}const {data:updated,error}=await db.from(table).update({status,approved_at:status==='approved'?new Date().toISOString():null,revision:d.revision+1,updated_at:new Date().toISOString()}).eq('day',d.day).eq('revision',d.revision).select('day').maybeSingle();if(error||!updated)skipped++;else changed++;}
  return reply({message:`${changed} ${status==='approved'?'approved':'returned to draft'}; ${skipped+dates.length-(data?.length??0)} unchanged. A reviewed, approved date releases automatically.`});
 }
 return reply({error:'Invalid action.'},400);
 }catch{return reply({error:'Could not update scheduling. Reload to check the result.'},503);}}
