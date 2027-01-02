"use client";
import {useState} from "react";
import WorkoutEditor from "../../components/WorkoutEditor";
import type {WorkoutMap} from "../../lib/storage";
import type {StructuredExerciseRow as Row} from "../../lib/structuredNotes";
const date="2027-01-01";
function sets(name:string,n:number,targetReps:string,rest=90):Row[]{
 return Array.from({length:n},()=>({name,prescribedName:name,planned:true,sets:"1",targetReps,targetRest:rest+" sec",completed:false,unit:"",reps:"",weight:"",setType:"normal"}));
}
function examples():WorkoutMap{
 const block={kind:"superset" as const,id:"B1",restSeconds:75};
 const rows=[...sets("Deadlift",3,"5",240),...sets("Dumbbell bench press",3,"8-10"),
 ...[1,2].flatMap(blockRound=>["Machine row","Dumbbell lateral raise"].map(name=>({...sets(name,1,"10")[0],block,blockRound}))),
 ...sets("Plank",2,"30 sec",60)];
 const coach=sets("Leg press",2,"8",120).map(r=>({...r,alternatives:["Dumbbell goblet squat"]}));
 return {[date]:{entries:[{id:"example",title:"Full body strength",mode:"structured",notes:"",structured:{workoutName:"Full body strength",rows}},
 {id:"trainer_sample",title:"Coach session",mode:"structured",notes:"",structured:{workoutName:"Coach session",rows:[...coach,...sets("Seated leg curl",3,"10")]}}]}};
}
export default function Demo(){
 const [data,setData]=useState(examples),[open,setOpen]=useState(true),[notice,setNotice]=useState("");
 return <main style={{maxWidth:600,margin:"auto",padding:24}}>
 {!open&&<><h1>Workout editor preview</h1><p>Two sample workouts. Changes stay in this tab.</p>
 <button className="btn btnSoft" onClick={()=>setOpen(true)}>Reopen workout</button>{" "}
 <button className="btn btnSoft" onClick={()=>{setData(examples());setOpen(true)}}>Reset examples</button></>}
 {open&&<WorkoutEditor demoMode sandboxMode date={date} workouts={data} setWorkouts={setData} onClose={()=>setOpen(false)} toast={s=>{setNotice(s);setTimeout(()=>setNotice(""),2500)}}/>}
 {notice&&<div role="status" className="toast">{notice}</div>}
 </main>;
}
