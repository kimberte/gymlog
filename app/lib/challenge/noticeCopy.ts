export type NoticeKind='drop'|'reminder';
export function reminderWindow(hour:number){return hour>=17&&hour<21;}
export function incompleteReminder(kind:NoticeKind,completed:number){
 if(kind==='drop')return {subject:'Your Gym Log Challenge is ready!',text:'A new daily challenge has dropped. Take five to ten minutes, make it your own, and earn XP before midnight.',title:'Gym Log Challenge',body:'Your new daily five is ready! Complete it before midnight.'};
 const remaining=Math.max(0,5-completed);
 const body=completed>0?`You've completed ${completed} of 5 today. ${remaining} to go before midnight!`:'Your daily five is still open. Take 5–10 minutes to earn some XP before midnight.';
 return {subject:'Still time to finish your Gym Log Challenge!',text:body,title:'Gym Log Challenge reminder',body};
}
export function noticeReceiptChannel(channel:'email'|'push',kind:NoticeKind){return kind==='reminder'?'reminder_'+channel:channel;}
export function noticeEmailKey(userId:string,day:string,kind:NoticeKind){return (kind==='reminder'?'challenge-reminder-':'challenge-')+userId+'-'+day;}
export function noticePushTag(day:string,kind:NoticeKind){return (kind==='reminder'?'gym-log-challenge-reminder-':'gym-log-challenge-')+day;}
