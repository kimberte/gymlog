"use client";
import {useState} from "react";
import type {WorkoutMap} from "../../lib/storage";
import {planProgress,plusDays} from "../../lib/firstWeek";
import {programMessage} from "../../lib/programMessages";
import FirstWeekCard from "../../components/FirstWeekCard";

const stages=["Welcome","Missed start","First win","Week one"];
const name="Walk and Lift With Dumbbells for Beginners";
const batch="1799107200000_abcd";
export default function FirstWeekDemo(){
 const [index,setIndex]=useState(0),[opened,setOpened]=useState("");
 const today=["2027-01-04","2027-01-05","2027-01-04","2027-01-10"][index];
 const completed=[0,0,1,2][index];
 const workouts:WorkoutMap={};
 for(let i=0;i<8;i++){
   const date=plusDays("2027-01-04",Math.floor(i/2)*7+(i%2)*3);
   workouts[date]={entries:[{id:"program_"+batch+"_"+i,title:i%2?"Hinge and walk":"Squat and walk",notes:"",scheduledTime:"18:00",completedAt:i<completed?date+"T18:40:00":null}]};
 }
 const p=planProgress(workouts,batch,today)!;
 const note=programMessage(index===0?"welcome":index===1?"followup":"weekly",name,p,today);
 const entry=index===0||index===2?p.first.id:undefined;
 return <main style={{maxWidth:740,margin:"0 auto",padding:"36px 18px",lineHeight:1.5}}>
 <small style={{fontWeight:800,letterSpacing:2}}>GYM LOG / PREVIEW</small>
 <h1 style={{fontSize:"clamp(28px,6vw,44px)",lineHeight:1.1}}>Your first week</h1>
 <p>Sample calendar · Monday and Thursday at 6 PM. Nothing is saved or sent.</p>
 <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{stages.map((s,i)=><button key={s} type="button" aria-pressed={index===i} onClick={()=>{setOpened("");setIndex(i)}} style={{padding:"10px 14px",fontWeight:700,border:"1px solid #8886",borderRadius:18,color:index===i?"#111":"inherit",background:index===i?"#ff7439":"transparent"}}>{s}</button>)}</div>
 <h2 style={{fontSize:18,marginTop:30}}>{entry?"Workout editor":"Calendar"} · {today}</h2>
 <FirstWeekCard key={index} workouts={workouts} entry={entry} sample={{batch,name,today}} open={setOpened}/>
 {opened&&<p role="status">Opens {workouts[opened].entries[0].title} on {opened}.</p>}
 {index===0&&<><h2 style={{fontSize:18}}>Push reminder · 5:30 PM</h2><p>Squat and walk · 6:00 PM</p><small>Only with push and workout reminders enabled.</small></>}
 {note&&index!==2&&<><h2 style={{fontSize:18}}>Email draft · delivery off</h2><article style={{background:"#fff",color:"#17191f",padding:22,borderRadius:16,border:"1px solid #bbb7"}}><strong style={{color:"#b74008"}}>GYM LOG</strong><h3>{note.subject}</h3><p>{note.body}</p><strong>{note.action} →</strong></article></>}
 </main>
}
