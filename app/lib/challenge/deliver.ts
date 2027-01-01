import type {SupabaseClient} from '@supabase/supabase-js';
import {sendPush} from '../coachingPush';
import {challengeMode} from './access';
import {dateKey} from './schedule';
import {incompleteReminder,noticeEmailKey,noticePushTag,noticeReceiptChannel,reminderWindow,type NoticeKind} from './noticeCopy';

type Channel='push'|'email';
type Receipt={user_id:string;day:string};
type Counts={sent:number;failed:number;skipped:number};
const empty=():Counts=>({sent:0,failed:0,skipped:0});
async function currentReminderProgress(db:SupabaseClient,row:Receipt,timezone:string):Promise<number|null>{
 const {day,hour}=dateKey(new Date(),timezone);
 if(day!==row.day||!reminderWindow(hour))return null;
 const {data,error}=await db.from('gl_challenge_days').select('completed_count').eq('user_id',row.user_id).eq('day',row.day).maybeSingle();
 if(error)throw error;
 const completed=data?.completed_count??0;
 return completed>=5?null:completed;
}

async function deliverBatch(db:SupabaseClient,channel:Channel,kind:NoticeKind):Promise<Counts>{
 const counts=empty(),reminder=kind==='reminder',receiptChannel=noticeReceiptChannel(channel,kind);
 const {data,error}=await db.rpc(reminder?'gl_challenge_claim_reminder':'gl_challenge_claim_notice',{p_channel:channel,p_limit:5});if(error)return {...counts,failed:1};
 await Promise.all((data??[]).map(async(row:Receipt)=>{
  let state='failed';
  try{
   const {data:profile,error:prefError}=await db.from('gl_challenge_profiles').select('daily_email,daily_push,timezone,evening_reminder').eq('user_id',row.user_id).maybeSingle();
   if(prefError)throw prefError;
   if(!profile||!profile[channel==='email'?'daily_email':'daily_push']||(reminder&&!profile.evening_reminder))state='skipped';
   else if(channel==='email'){
    const {data:{user},error}=await db.auth.admin.getUserById(row.user_id);if(error)throw error;
    if(!user?.email||!user.email_confirmed_at)state='skipped';
    else{
     // Re-read completion immediately before contacting the provider. Missing day = not started.
     const completed=reminder?await currentReminderProgress(db,row,profile.timezone):0;
     if(completed===null)state='skipped';
     else{
      const copy=incompleteReminder(kind,completed);
      const key=process.env.RESEND_API_KEY,from=process.env.RESEND_FROM_EMAIL;if(!key||!from)throw Error('Missing email configuration');
      const result=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':noticeEmailKey(row.user_id,row.day,kind)},body:JSON.stringify({from:`Gym Log <${from}>`,to:[user.email],subject:copy.subject,text:copy.text+'\n\nOpen your challenge: https://www.gymlogapp.com/challenge\n\nManage daily emails and evening reminders in your Challenge settings.'}),signal:AbortSignal.timeout(4000)});
      if(result.ok)state='sent';else if(result.status>=400&&result.status<500&&![408,409,429].includes(result.status))state='skipped';
     }
    }
   }else{
    const {data:devices,error}=await db.from('coaching_push_devices').select('endpoint,p256dh,auth').eq('user_id',row.user_id).limit(10);if(error)throw error;
    if(!devices?.length)state='skipped';
    else{
     const completed=reminder?await currentReminderProgress(db,row,profile.timezone):0;
     if(completed===null)state='skipped';
     else{
      const copy=incompleteReminder(kind,completed);
      const codes=await Promise.all(devices.map(async device=>{try{const status=await sendPush(device,{title:copy.title,body:copy.body,url:'/challenge',tag:noticePushTag(row.day,kind)});if(status===404||status===410)await db.from('coaching_push_devices').delete().eq('endpoint',device.endpoint).eq('user_id',row.user_id);return status;}catch{return 503;}}));
      state=codes.some(s=>s>=200&&s<300)?'sent':codes.some(s=>s>=500||s===408||s===429)?'failed':'skipped';
     }
    }
   }
  }catch{state='failed';}
  if(state==='sent')counts.sent++;else if(state==='skipped')counts.skipped++;else counts.failed++;
  await db.from('gl_challenge_notice').update({state}).eq('user_id',row.user_id).eq('day',row.day).eq('channel',receiptChannel).eq('state','processing');
 }));
 return counts;
}

export async function deliverChallengeNotices(db:SupabaseClient,channel:Channel){
 if(challengeMode()!=='live')return {...empty(),reminder:empty()};
 const [drop,reminder]=await Promise.all([
  deliverBatch(db,channel,'drop').catch(()=>({...empty(),failed:1})),
  deliverBatch(db,channel,'reminder').catch(()=>({...empty(),failed:1}))
 ]);
 return {sent:drop.sent+reminder.sent,failed:drop.failed+reminder.failed,skipped:drop.skipped+reminder.skipped,reminder};
}
