import {plusDays,planProgress} from "./firstWeek";
type Progress=NonNullable<ReturnType<typeof planProgress>>;
type Message={subject:string;body:string;action:string;url:string};
export function programMessage(kind:"welcome"|"followup"|"weekly",name:string,plan:Progress,today:string):Message|null{
  const session=plan.next;
  const date=session?new Date(session.date+"T12:00:00").toLocaleDateString("en-CA",{weekday:"long",month:"long",day:"numeric"}):"";
  const url=session?"/?workoutDate="+session.date:"/workout-programs";
  if(kind==="welcome"){
    if(plan.done||!session||session.date<today)return null;
    return {subject:"Your first session is on the calendar",body:name+" starts "+date+". Open the workout to review your exercises. When you train, record your first set and mark it done.",action:"Review my first workout",url};
  }
  if(kind==="followup"){
    if(!session||!plan.missed||today!==plusDays(plan.first.date,1))return null;
    return {subject:"Ready for your first workout?",body:"Your "+name+" plan is still here. "+(session.date>today?"Your next session is "+date+". ":"")+"Start with one session that fits your week. No need to catch up all at once.",action:"Review my schedule",url};
  }
  if(!plan.week)return null;
  return {subject:plan.week+" workout"+(plan.week===1?"":"s")+" completed in the last 7 days",body:name+" · "+plan.done+" of "+plan.sessions.length+" sessions complete. "+(!session?"You finished the program. Choose a new goal when you’re ready.":session.date>=today?"Your next workout is scheduled for "+date+".":"Pick a new time for your remaining workouts."),action:session?"View my next workout":"Explore programs",url};
}
