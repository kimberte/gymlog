import {challengeSession,reply} from '../../lib/challenge/access';
import {tailor,validPreference,alternatives,estimateMinutes,replacementOptions,type Activity,type Preference} from '../../lib/challenge/catalog';
import {dateKey,validZone} from '../../lib/challenge/schedule';
import type {SupabaseClient} from '@supabase/supabase-js';
import {normalizeCapabilities,validCapabilities} from '../../lib/challenge/capabilities';
import {historyCutoff,historyPage,HISTORY_PAGE_SIZE,type HistoryRow} from '../../lib/challenge/history';
import {EMPTY_STATS} from '../../lib/challenge/stats';
import {isAvatarIndex} from '../../lib/challenge/game';
export const dynamic='force-dynamic';
type Profile=Preference&{timezone:string;alias:string|null;public_rank:boolean;daily_email:boolean;daily_push:boolean;evening_reminder:boolean;avatar:number|null};
type Day={day:string;title:string;tasks:Activity[];original_tasks:Activity[];mask:number;revision:number};
const profiles='gl_challenge_profiles',days='gl_challenge_days',schedule='gl_challenge_schedule';
const profileFields='level,equipment,limits,excluded,capabilities,timezone,alias,public_rank,daily_email,daily_push,evening_reminder,avatar';
async function getProfile(db:SupabaseClient,userId:string):Promise<Profile|null>{const {data,error}=await db.from(profiles).select(profileFields).eq('user_id',userId).maybeSingle();if(error)throw error;return data?{...data,capabilities:normalizeCapabilities(data.capabilities)} as Profile:null;}
async function getDay(db:SupabaseClient,userId:string,day:string):Promise<Day|null>{const {data,error}=await db.from(days).select('day,title,tasks,original_tasks,mask,revision').eq('user_id',userId).eq('day',day).maybeSingle();if(error)throw error;return data as Day|null;}
async function state(db:SupabaseClient,userId:string){
 const profile=await getProfile(db,userId);if(!profile)return {profile:null,challenge:null,stats:EMPTY_STATS,availability:'setup'};
 const {day,hour}=dateKey(new Date(),profile.timezone);
 let challenge:Day|null=null;
 if(hour>=5){
  challenge=await getDay(db,userId,day);
  if(!challenge){const {data:plan,error}=await db.from(schedule).select('title,families').eq('day',day).eq('status','approved').maybeSingle();if(error)throw error;if(plan){const tasks=tailor(plan.families,profile);if(tasks.length===5){const {error:insertError}=await db.from(days).upsert({user_id:userId,day,title:plan.title,tasks},{onConflict:'user_id,day',ignoreDuplicates:true});if(insertError)throw insertError;challenge=await getDay(db,userId,day);}}}
 }
 const {data:stats,error}=await db.rpc('gl_challenge_stats',{p_user:userId,p_today:day});if(error)throw error;
 return {profile,challenge,stats,day,availability:hour<5?'early':challenge?'open':'unscheduled',estimate:challenge?estimateMinutes(challenge.tasks):null,alternatives:challenge?alternatives(profile,challenge.tasks.map(a=>a.family)):[]};
}
export async function GET(req:Request){
 try{const session=await challengeSession(req);if(!session)return reply({error:'Sign in with an eligible verified Gym Log account.'},401);
 const params=new URL(req.url).searchParams;
 if(params.has('history')){
  const profile=await getProfile(session.db,session.user.id);if(!profile)return reply({rows:[],nextBefore:null});
  const today=dateKey(new Date(),profile.timezone).day,cutoff=historyCutoff(today,params.get('before'));
  if(!cutoff)return reply({error:'Invalid history date.'},400);
  const {data,error}=await session.db.from(days).select('day,title,tasks,original_tasks,mask').eq('user_id',session.user.id).lt('day',cutoff).order('day',{ascending:false}).limit(HISTORY_PAGE_SIZE+1);
  if(error)throw error;return reply(historyPage((data??[]) as HistoryRow[]));
 }
 const period=params.get('leaderboard');
 if(period){if(!['week','month','all','streak'].includes(period))return reply({error:'Invalid period.'},400);const {data,error}=await session.db.rpc('gl_challenge_leaderboard',{p_period:period});if(error)throw error;
  const rows=(data??[]) as {alias:string;xp:number;full_days:number;best_streak:number;rank:number}[];
  if(!rows.length)return reply({rows:[]});
  const {data:avatars,error:avatarError}=await session.db.from(profiles).select('alias,avatar').eq('public_rank',true).in('alias',rows.map(r=>r.alias));if(avatarError)throw avatarError;
  const lookup=new Map((avatars??[]).map(r=>[r.alias,r.avatar]));return reply({rows:rows.filter(r=>lookup.has(r.alias)).map(r=>({...r,avatar:lookup.get(r.alias)??null}))});
 }
 return reply(await state(session.db,session.user.id));}catch{return reply({error:'Challenge service is not available yet. Please try again later.'},503);}
}
export async function POST(req:Request){
 try{const session=await challengeSession(req);if(!session)return reply({error:'Sign in with an eligible verified Gym Log account.'},401);const {db,user}=session;
 const raw=await req.text();if(raw.length>16000)return reply({error:'Request too large.'},413);let body;try{body=JSON.parse(raw);}catch{return reply({error:'Invalid request.'},400);}
 if(body?.action==='profile'){
  const input=body.profile;const old=await getProfile(db,user.id);
  if(!input||!validCapabilities(input.capabilities)||!validPreference({...input,capabilities:normalizeCapabilities(input.capabilities)}))return reply({error:'Choose a valid level and at least five compatible movements.'},400);const p={...input,capabilities:normalizeCapabilities(input.capabilities)} as Profile;
  if(!validZone(old?.timezone??p.timezone)||typeof p.public_rank!=='boolean'||typeof p.daily_email!=='boolean'||typeof p.daily_push!=='boolean'||(p.evening_reminder!==undefined&&typeof p.evening_reminder!=='boolean')||(p.avatar!==undefined&&p.avatar!==null&&!isAvatarIndex(p.avatar)))return reply({error:'Choose a valid level, time zone and at least five compatible movements.'},400);
  // Alias is independent of account email and is never inferred from the user name.
  const alias=typeof p.alias==='string'?p.alias.trim().toLowerCase()||null:null;
  if((alias&&!/^[a-z0-9_]{3,24}$/.test(alias))||(p.public_rank&&!alias))return reply({error:'Use a 3–24 character username (letters, digits, underscore).'},400);
  const values={level:p.level,equipment:[...new Set(p.equipment)],limits:[...new Set(p.limits)],excluded:[...new Set(p.excluded)],capabilities:p.capabilities,timezone:old?.timezone??p.timezone,alias,public_rank:p.public_rank,daily_email:p.daily_email,daily_push:p.daily_push,evening_reminder:p.evening_reminder??old?.evening_reminder??true,avatar:p.avatar===undefined?old?.avatar??null:p.avatar,updated_at:new Date().toISOString()};
  const {error}=old?await db.from(profiles).update(values).eq('user_id',user.id):await db.from(profiles).insert({...values,user_id:user.id});
  if(error?.code==='23505')return reply({error:'That username is unavailable, or your setup has already been saved. Reload and try again.'},409);if(error)throw error;
  return reply(await state(db,user.id));
 }
 if(body?.action!=='complete'&&body?.action!=='swap')return reply({error:'Invalid action.'},400);
 const profile=await getProfile(db,user.id);if(!profile)return reply({error:'Set up your challenge profile first.'},409);
 const {day,hour}=dateKey(new Date(),profile.timezone);
 if(hour<5||body.day!==day)return reply({error:'That challenge is no longer open.'},409);
 if(!Number.isInteger(body.slot)||body.slot<0||body.slot>4||!Number.isInteger(body.revision))return reply({error:'Invalid activity.'},400);
 const existing=await getDay(db,user.id,day);if(!existing||existing.revision!==body.revision)return reply({error:'Challenge changed. Refresh and try again.'},409);
 let replacement:Activity|null=null;
 if(body.action==='swap'){
  if(existing.mask&(1<<body.slot))return reply({error:'Uncheck this activity before replacing it.'},409);
  replacement=replacementOptions(profile,existing.tasks,body.slot).find(a=>a.id===body.activityId)??null;if(!replacement)return reply({error:'Choose a compatible replacement.'},400);
 }else if(typeof body.done!=='boolean')return reply({error:'Invalid completion.'},400);
 const {data,error}=await db.rpc('gl_challenge_mutate',{p_user:user.id,p_day:day,p_slot:body.slot,p_revision:body.revision,p_done:body.action==='complete'?body.done:null,p_swap:replacement});if(error)throw error;if(!data?.length)return reply({error:'Challenge changed or expired. Refresh and try again.'},409);
 return reply(await state(db,user.id));
 }catch{return reply({error:'Could not save your challenge. Please try again.'},503);}
}
