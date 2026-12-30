import type {SupabaseClient} from '@supabase/supabase-js';
import {sendPush} from '../coachingPush';
import {challengeMode} from './access';
export async function deliverChallengeNotices(db:SupabaseClient,channel:'push'|'email'){
 let sent=0,failed=0,skipped=0;
 if(challengeMode()!=='live')return {sent,failed,skipped};
 const {data,error}=await db.rpc('gl_challenge_claim_notice',{p_channel:channel,p_limit:5});if(error)return {sent,failed:1,skipped};
 await Promise.all((data??[]).map(async(row:{user_id:string;day:string})=>{let state='failed';try{
  const {data:profile,error:prefError}=await db.from('gl_challenge_profiles').select('daily_email,daily_push,timezone').eq('user_id',row.user_id).maybeSingle();if(prefError)throw prefError;
  if(!profile||!profile[channel==='email'?'daily_email':'daily_push'])state='skipped';
  else if(channel==='email'){
   const {data:{user},error}=await db.auth.admin.getUserById(row.user_id);if(error)throw error;if(!user?.email||!user.email_confirmed_at)state='skipped';
   else {const key=process.env.RESEND_API_KEY,from=process.env.RESEND_FROM_EMAIL;if(!key||!from)throw Error('Missing email configuration');const result=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':`challenge-${row.user_id}-${row.day}`},body:JSON.stringify({from:`Gym Log <${from}>`,to:[user.email],subject:'Your Gym Log Challenge is ready!',text:'A new daily challenge has dropped. Take five to ten minutes, make it your own, and earn XP before midnight.\n\nOpen your challenge: https://www.gymlogapp.com/challenge\n\nYou can turn off these daily emails in your Challenge settings.'}),signal:AbortSignal.timeout(4000)});if(result.ok)state='sent';else if(result.status>=400&&result.status<500&&![408,409,429].includes(result.status))state='skipped';}
  }else{
   const {data:devices,error}=await db.from('coaching_push_devices').select('endpoint,p256dh,auth').eq('user_id',row.user_id).limit(10);if(error)throw error;if(!devices?.length)state='skipped';else{const codes=await Promise.all(devices.map(async device=>{try{const status=await sendPush(device,{title:'Gym Log Challenge',body:'Your new daily five is ready! Complete it before midnight.',url:'/challenge',tag:'gym-log-challenge-'+row.day});if(status===404||status===410)await db.from('coaching_push_devices').delete().eq('endpoint',device.endpoint).eq('user_id',row.user_id);return status;}catch{return 503;}}));state=codes.some(s=>s>=200&&s<300)?'sent':codes.some(s=>s>=500||s===408||s===429)?'failed':'skipped';}
  }
 }catch{state='failed';}if(state==='sent')sent++;else if(state==='skipped')skipped++;else failed++;
 await db.from('gl_challenge_notice').update({state}).eq('user_id',row.user_id).eq('day',row.day).eq('channel',channel).eq('state','processing');}));
 return {sent,failed,skipped};
}
