import type {ProgramWorkout} from "./programWorkouts";
import {getMasterExercise} from "../lib/exerciseRegistry";
import {writePrescription,type SetTarget} from "../lib/structuredCoaching";

// Independently authored tracking plans. These are not reproductions of the named programs.
// The legacy source summaries remain in specificPrograms*.ts. Each day here has explicitly
// selected exercise, set count, target and rest; progression never assumes a user's 1RM.
type E=[name:string,sets:number,target:string,rest:number,notes?:string];
type D=[focus:string,offset:number,ex:E[]];
type Plan={weeks:number;days:D[];progression:string;style:"strength"|"muscle"|"skill"|"conditioning";};
const e=(name:string,sets:number,target:string,rest:number,notes?:string):E=>[name,sets,target,rest,notes];
const d=(focus:string,offset:number,...ex:E[]):D=>[focus,offset,ex];
const squat=(n=3,t="5-6",r=180)=>e("Back squat",n,t,r);
const bench=(n=3,t="5-6",r=180)=>e("Barbell bench press",n,t,r);
const dead=(n=2,t="4-6",r=180)=>e("Barbell deadlift",n,t,r);
const press=(n=3,t="6-8",r=120)=>e("Barbell overhead press",n,t,r);
const row=(n=3,t="8-12",r=90)=>e("Barbell row",n,t,r);
const pul=(n=3,t="8-12",r=90)=>e("Cable lat pulldown",n,t,r);
const chin=(n=2,t="5-8",r=120)=>e("Chin-up",n,t,r,"Use assistance if needed to maintain the target effort.");
const dbbench=(n=3,t="8-12")=>e("Dumbbell bench press",n,t,120);
const inc=(n=3,t="8-12")=>e("Incline dumbbell bench press",n,t,120);
const dbrow=(n=3,t="8-12")=>e("Single-arm dumbbell row",n,t,90,"Per side.");
const csr=(n=3,t="8-12")=>e("Chest-supported dumbbell row",n,t,90);
const cableRow=(n=3,t="8-12")=>e("Cable row (seated)",n,t,90);
const rdl=(n=2,t="8-10")=>e("Romanian deadlift",n,t,120);
const dbRdl=(n=2,t="8-12")=>e("Dumbbell Romanian deadlift",n,t,120);
const front=(n=2,t="6-8")=>e("Front squat",n,t,150);
const pauseSquat=(n=2,t="4-6")=>e("Pause squat",n,t,150);
const pauseBench=(n=3,t="4-6")=>e("Pause bench press",n,t,150);
const split=(n=2,t="8-10")=>e("Bulgarian split squat (dumbbell)",n,t,90,"Per leg.");
const legpress=(n=3,t="10-12")=>e("Leg press",n,t,120);
const legcurl=(n=2,t="10-15")=>e("Seated leg curl",n,t,75);
const legext=(n=2,t="10-15")=>e("Leg extension (machine)",n,t,75);
const calf=(n=2,t="12-20")=>e("Calf raise (standing)",n,t,60);
const curl=(n=2,t="10-15")=>e("Bicep curl (dumbbell)",n,t,60);
const tri=(n=2,t="10-15")=>e("Cable triceps pushdown",n,t,60);
const lateral=(n=2,t="12-20")=>e("Dumbbell lateral raise",n,t,60);
const rear=(n=2,t="12-20")=>e("Dumbbell rear delt fly",n,t,60);
const fly=(n=2,t="10-15")=>e("Cable fly",n,t,75);
const plank=(n=2,t="25-40 sec")=>e("Plank",n,t,60);
const bug=(n=2,t="8-10")=>e("Dead bug",n,t,45,"Per side.");
const bridge=(n=2,t="10-15")=>e("Glute bridge",n,t,75);
const pushup=(n=2,t="6-12")=>e("Push-up",n,t,75,"Use an incline if needed.");
const goblet=(n=3,t="8-12")=>e("Goblet squat",n,t,90);
const hip=(n=3,t="8-12")=>e("Barbell hip thrust",n,t,120);
const kbSquat=(n=2,t="8-10")=>e("Kettlebell goblet squat",n,t,90);
const kbPress=(n=3,t="5-8")=>e("Kettlebell press",n,t,90,"Per side; use a load you can control.");
const swing=(n=3,t="8-10")=>e("Kettlebell swing",n,t,90,"Technical practice; learn the hinge first and stop before technique deteriorates.");
const kbDead=(n=3,t="8-10")=>e("Kettlebell deadlift",n,t,90);
const kbRow=(n=2,t="8-12")=>e("Kettlebell row",n,t,90,"Per side.");
const kbCarry=(n=2,t="20-35 sec")=>e("Suitcase carry (kettlebell)",n,t,60,"Per side.");
const getup=(n=2,t="1-2")=>e("Kettlebell Turkish get-up",n,t,120,"Per side. Practice unloaded before adding weight.");
const strength=(weeks:number,days:D[],progression="Build gradually within the prescribed rep ranges. Increase the smallest practical load only after all sets meet the target with good technique and at least two reps in reserve. Use easier volume and effort in the final week."):Plan=>({weeks,days,progression,style:"strength"});
const muscle=(days:D[],progression="Use double progression: add reps within the range, then increase load modestly when all sets reach the upper end with good form. Weeks 1–3 build gradually; week 4 reduces sets and effort."):Plan=>({weeks:4,days,progression,style:"muscle"});
const skill=(days:D[],progression="Keep technique and control ahead of load or density. Increase one variable gradually when all work feels repeatable; use an easier fourth week."):Plan=>({weeks:4,days,progression,style:"skill"});
const conditioning=(days:D[],progression="Increase only one of duration, repetitions or intensity at a time. Keep most work submaximal; use easier sessions and reduce duration if recovery is inadequate."):Plan=>({weeks:4,days,progression,style:"conditioning"});
const plans:Record<string,Plan>={
 "starting-strength":strength(4,[d("Novice A",0,squat(3,"5"),bench(3,"5"),dead(1,"5")),d("Novice B",2,squat(3,"5"),press(3,"5"),row(2,"6-8")),d("Novice C",4,squat(3,"5"),bench(3,"5"),dead(1,"5"))],"Train on nonconsecutive days. Alternate the bench and overhead emphasis on successive weeks; use small load increases only while sets remain controlled. Reduce load if technique deteriorates."),
 "531":strength(4,[d("Squat strength",0,squat(3,"3-5"),squat(2,"6-8",120),row(),plank()),d("Press strength",1,press(3,"4-6",180),bench(2,"8-10"),chin(),curl()),d("Deadlift strength",3,dead(3,"3-5"),front(2,"6-8"),row(2),bug()),d("Bench strength",5,bench(3,"3-5"),press(2,"8-10"),chin(),curl())]),
 "phul":strength(4,[d("Upper power",0,bench(3,"4-6"),row(3,"5-6",150),press(2,"6-8"),pul(2),curl(2)),d("Lower power",1,squat(3,"4-6"),dead(2,"4-5"),legpress(2),legcurl(2),calf()),d("Upper hypertrophy",3,inc(),csr(),e("Dumbbell shoulder press",2,"8-12",90),lateral(),curl(),tri()),d("Lower hypertrophy",5,front(3,"8-10"),rdl(2,"8-12"),legpress(2),legcurl(),calf())]),
 "phat":strength(4,[d("Upper power",0,bench(3,"4-6"),row(3,"5-6",150),press(2,"6-8"),chin(),curl()),d("Lower power",1,squat(3,"4-6"),rdl(3,"6-8"),legpress(2),calf()),d("Back and shoulders",3,csr(3),pul(3),e("Dumbbell shoulder press",2,"8-12",90),lateral(),rear()),d("Lower hypertrophy",4,front(3,"8-10"),legpress(2),legcurl(3),legext(2),calf()),d("Chest and arms",6,inc(),dbbench(2),fly(),curl(3),tri(3))]),
 "arnold-split":muscle([d("Chest and back A",0,bench(3,"6-8"),row(),inc(2),pul(2)),d("Shoulders and arms A",1,press(3,"6-8"),lateral(3),rear(),curl(),tri()),d("Legs A",2,squat(3,"6-8"),rdl(),legpress(2),calf()),d("Chest and back B",3,dbbench(),csr(),fly(),pul(2)),d("Shoulders and arms B",4,e("Dumbbell shoulder press",3,"8-12",120),lateral(),curl(3),tri(3)),d("Legs B",5,front(3,"8-10"),legcurl(3),legext(),calf())]),
 "nsuns-531":strength(4,[d("Bench volume and squat",0,bench(4,"5-6"),squat(3,"6-8",150),row(2),curl()),d("Deadlift and press",1,dead(3,"4-5"),press(3,"6-8"),chin(),plank()),d("Bench intensity and squat volume",3,bench(3,"3-5"),pauseSquat(3,"5-6"),row(2),press(2,"8-10")),d("Press and hinge volume",5,press(3,"4-6",180),rdl(3,"6-8"),chin(),bug())],"Use the heavier first lift and moderate secondary lift; increase load conservatively, not by a fixed weekly amount. Maintain two or more reps in reserve and reduce volume in week 4."),
 "gzclp":strength(4,[d("Squat priority",0,squat(4,"4-5"),bench(3,"8-10",120),row(2,"10-15")),d("Press priority",2,press(4,"4-5",150),dead(2,"6-8",150),chin(2,"5-8")),d("Bench and squat volume",4,bench(4,"4-5"),squat(3,"8-10",120),row(2,"10-15"))]),
 "candito-6-week":strength(6,[d("Lower strength",0,squat(3,"4-6"),dead(2,"4-6"),front(2,"6-8"),plank()),d("Upper strength",1,bench(3,"4-6"),row(3,"6-8",120),press(2,"6-8"),chin()),d("Lower volume",3,pauseSquat(3,"6-8"),rdl(2,"8-10"),split(),bug()),d("Upper volume",5,pauseBench(3,"6-8"),row(),press(2,"8-10"),curl())],"Weeks 1–2 build volume, week 3 transitions to heavier submaximal work, weeks 4–5 emphasize strength, week 6 reduces volume. No max test required."),
 "texas-method":strength(4,[d("Volume",0,squat(4,"5"),bench(4,"5"),row(3,"6-8",120)),d("Light recovery",2,squat(2,"5",120),press(2,"6-8"),chin(2,"5-8")),d("Intensity",4,squat(3,"3-5"),bench(3,"3-5"),dead(1,"4-5"))]),
 "madcow-5x5":strength(4,[d("Moderate full body",0,squat(3,"5"),bench(3,"5"),row(3,"5-6",150)),d("Light squat and hinge",2,squat(2,"5",120),press(3,"5-6",150),dead(2,"5")),d("Heavier full body",4,squat(3,"3-5"),bench(3,"3-5"),row(3,"5-6",150))]),
 "greyskull-lp":strength(4,[d("Full body A",0,bench(3,"5"),squat(3,"5"),row(2,"8-10")),d("Full body B",2,press(3,"5"),dead(1,"5"),chin(2,"5-8")),d("Full body C",4,bench(3,"5"),squat(3,"5"),curl(2,"8-12"))]),
 "fierce-5":strength(4,[d("Full body A",0,squat(3,"5-6"),bench(3,"5-6"),row(3,"6-8"),rear(2),calf()),d("Full body B",2,front(3,"6-8"),press(3,"6-8"),rdl(2),pul(3),bug()),d("Full body C",4,squat(3,"5-6"),bench(3,"5-6"),csr(3),tri(2),calf())]),
 "531-bbb":strength(4,[d("Press and supplemental volume",0,press(3,"4-6",180),press(3,"10",120),chin(3),bug()),d("Deadlift and hinge volume",1,dead(3,"3-5"),rdl(3,"8-10"),row(2),plank()),d("Bench and supplemental volume",3,bench(3,"4-6"),bench(3,"10",120),chin(3),curl()),d("Squat and supplemental volume",5,squat(3,"4-6"),squat(3,"8-10",150),front(2,"6-8"),bug())]),
 "reddit-ppl":muscle([d("Push A",0,bench(3,"6-8"),press(2),inc(2),lateral(),tri()),d("Pull A",1,row(3),pul(3),rear(),curl()),d("Legs A",2,squat(3,"6-8"),legcurl(2),legpress(2),calf()),d("Push B",3,dbbench(),e("Dumbbell shoulder press",2,"8-12",90),fly(),tri()),d("Pull B",4,csr(),pul(2),rear(),curl(3)),d("Legs B",5,rdl(3),legpress(3),legext(),calf())]),
 "jeff-nippard-fundamentals":muscle([d("Upper A",0,dbbench(),cableRow(),pul(2),lateral(),tri()),d("Lower A",1,goblet(3),dbRdl(),legcurl(),calf()),d("Upper B",3,inc(),csr(),e("Dumbbell shoulder press",2,"8-12",90),curl(),rear()),d("Lower B",5,legpress(3),split(),legext(),bug())]),
 "jeff-nippard-ppl":muscle([d("Push A",0,bench(3,"6-8"),inc(2),lateral(3),tri()),d("Pull A",1,pul(3),csr(3),rear(2),curl()),d("Legs A",2,squat(3,"6-8"),rdl(),legcurl(),calf()),d("Push B",3,dbbench(),e("Dumbbell shoulder press",3,"8-12",90),fly(2),tri()),d("Pull B",4,cableRow(3),pul(2),rear(3),curl(2)),d("Legs B",5,legpress(3),split(),legext(),calf())]),
 "jeff-nippard-upper-lower":muscle([d("Upper A",0,bench(3,"6-8"),csr(3),pul(2),lateral(),tri()),d("Lower A",1,squat(3,"6-8"),rdl(),legcurl(),calf()),d("Upper B",3,inc(),cableRow(),e("Dumbbell shoulder press",2,"8-12",90),rear(),curl()),d("Lower B",5,legpress(3),hip(2),split(),legext())]),
 "gzcl-jacked-tan":strength(4,[d("Squat priority",0,squat(3,"4-6"),front(3,"8-10"),rdl(),row(2,"10-15")),d("Bench priority",1,bench(3,"4-6"),inc(3,"8-12"),row(),tri()),d("Deadlift priority",3,dead(3,"3-5"),pauseSquat(2,"6-8"),pul(3),legcurl()),d("Press priority",5,press(3,"4-6",150),dbbench(3,"8-12"),csr(3),lateral(),curl())]),
 "simple-and-sinister":skill([d("Hinge technique",0,swing(3,"8"),getup(2,"1"),kbCarry(2)),d("Easy practice",1,kbDead(2),getup(1,"1"),bug()),d("Swing practice",2,swing(4,"8"),getup(2,"1")),d("Easy technique",4,kbDead(2),getup(1,"1"),kbCarry()),d("Swing and get-up",5,swing(3,"10"),getup(2,"1"))]),
 "arnold-golden-six":muscle([d("Full body A",0,squat(3,"8-10"),bench(3,"8-10",120),chin(),press(2),curl(),bug()),d("Full body B",2,squat(3,"8-10"),dbbench(),row(),press(2),curl(),plank()),d("Full body C",4,squat(3,"8-10"),bench(3,"8-10",120),chin(),press(2),curl(),bug())]),
 "dorian-yates-blood-and-guts":muscle([d("Chest and biceps",0,bench(2,"6-8"),inc(2),fly(1),curl(2)),d("Back",1,pul(2),csr(2),row(2,"8-10"),rear(2)),d("Shoulders and triceps",3,press(2),lateral(2),rear(1),tri(2)),d("Legs",5,legpress(2,"8-12"),rdl(2),legcurl(2),legext(2),calf(2))],"Use low-to-moderate work-set volume with thorough ramp-up sets. Keep at least one to two reps in reserve; forced reps and assisted failure are not prescribed."),
 "juggernaut-method":strength(4,[d("Squat accumulation",0,squat(4,"6-8",150),front(2,"8-10"),row(2),plank()),d("Bench accumulation",1,bench(4,"6-8",150),press(2,"8-10"),chin(3),curl()),d("Deadlift accumulation",3,dead(3,"5-6"),rdl(2),row(2),bug()),d("Press accumulation",5,press(4,"6-8",150),bench(2,"8-10"),chin(3),curl())],"Start with moderate-rep accumulation and gradually increase load within the range before moving to lower reps. This four-week alternative is one training block, not the official full multi-wave method."),
 "smolov-jr":strength(3,[d("Squat volume",0,squat(4,"6",150),plank()),d("Squat technique",2,pauseSquat(3,"5"),row(2)),d("Squat intensity",4,squat(4,"3-4"),bug())],"Three-day conservative squat specialization alternative. Build modestly for two weeks, then taper; this is deliberately not the original high-frequency Smolov Jr. loading scheme."),
 "russian-squat-routine":strength(6,[d("Squat volume",0,squat(4,"5-6"),row(2),plank()),d("Squat technique",2,pauseSquat(3,"4-5"),press(2),bug()),d("Squat intensity",4,squat(4,"3-4"),bench(2,"6-8"))],"Weeks 1–3 build repeatable squat volume, weeks 4–5 emphasize lower reps and manageable intensity, week 6 reduces sets and effort. No mandatory max test."),
 "coan-phillipi-deadlift":strength(10,[d("Deadlift specialization",0,dead(3,"3-5"),e("Pause deadlift",2,"4-6",150),row(3,"6-8"),e("Shrug (barbell)",2,"10-12",90),plank())],"Weeks 1–3 build technique and submaximal volume; weeks 4–6 build strength; week 7 is easier; weeks 8–9 use lower-rep submaximal work and week 10 tapers. Manage other training separately. Not the original percentage spreadsheet."),
 "mag-ort-deadlift":strength(4,[d("Deadlift priority",0,dead(3,"3-5"),row(2,"6-8"),plank()),d("Upper maintenance",2,bench(3,"6-8"),press(2),chin()),d("Hinge volume",4,rdl(3,"6-8"),front(2,"6-8"),row(2),bug())]),
 "westside-conjugate":strength(4,[d("Lower strength variation",0,pauseSquat(3,"3-5"),rdl(3,"6-8"),row(2),plank()),d("Upper strength variation",1,pauseBench(3,"3-5"),row(3,"6-8"),press(2),curl()),d("Lower speed technique",3,squat(4,"3",120),dead(3,"3",120),front(2,"6-8"),bug()),d("Upper speed technique",5,bench(4,"3",120),row(3),press(2),chin())],"Use light-to-moderate fast but controlled repetitions on speed days and submaximal heavy triples or fives on strength days. No maximal attempts or forced reps."),
 "rp-male-physique":muscle([d("Chest and back",0,inc(),csr(),pul(2),fly()),d("Quads and calves",1,squat(3,"6-10"),legpress(),legext(),calf()),d("Shoulders and arms",2,e("Dumbbell shoulder press",3,"8-12",120),lateral(3),rear(),curl(3),tri(3)),d("Posterior chain",4,rdl(3),hip(3),legcurl(3),calf()),d("Upper specialization",5,dbbench(3),cableRow(3),pul(2),lateral(),curl(),tri())]),
 "sheiko-beginner":strength(4,[d("Squat and bench technique",0,squat(3,"5"),bench(3,"5"),row(2),plank()),d("Deadlift and bench technique",2,dead(3,"4"),pauseBench(3,"5"),front(2,"6"),bug()),d("Squat and bench volume",4,pauseSquat(3,"5"),bench(4,"5"),row(2),chin())]),
 "candito-linear":strength(4,[d("Lower strength",0,squat(3,"4-6"),dead(2,"4-5"),plank()),d("Upper strength",2,bench(3,"4-6"),row(3,"6-8"),press(2),chin()),d("Controlled full body",4,pauseSquat(3,"6-8"),pauseBench(3,"6-8"),rdl(2),bug())]),
 "german-volume-training":muscle([d("Chest and back",0,bench(5,"8-10",120),row(5,"8-10",120),fly(2)),d("Legs",1,squat(4,"8-10",150),rdl(3,"8-10"),legcurl(2),calf()),d("Shoulders",2,press(3,"8-10"),lateral(3),rear()),d("Arms",4,curl(4,"8-12"),tri(4,"8-12"),e("Hammer curl (dumbbell)",2,"10-15",60)),d("Upper volume",5,inc(3),csr(3),pul(2),bug())],"This is a moderate-volume alternative, not a reproduction of the original 10×10 protocol. Increase volume only if recovery and technique remain good."),
 "mountain-dog-training":muscle([d("Chest",0,dbbench(2,"10-12"),bench(3,"6-8"),inc(2),fly(2)),d("Back",1,pul(2,"10-12"),csr(3),cableRow(2),rear()),d("Legs",2,legcurl(2),squat(3,"6-8"),legpress(3),legext(2),calf()),d("Shoulders",4,e("Dumbbell shoulder press",3,"8-12",120),lateral(3),rear(3)),d("Arms",5,curl(3),tri(3),e("Hammer curl (dumbbell)",2,"10-15",60),e("Overhead triceps extension (dumbbell)",2,"10-15",75))]),
 "easy-strength":skill([d("Easy strength A",0,squat(2,"5",120),bench(2,"5",120),row(2,"6-8"),plank()),d("Easy strength B",1,dead(2,"3",150),press(2,"5",120),chin(2,"5"),bug()),d("Easy strength C",2,squat(2,"5",120),bench(2,"5",120),row(2,"6-8")),d("Easy strength D",4,rdl(2,"5-6"),press(2,"5",120),chin(2,"5")),d("Easy strength E",5,squat(2,"5",120),bench(2,"5",120),row(2,"6-8"),plank())],"Keep every set easy and repeatable, about four reps in reserve. Do not add load at the expense of daily readiness."),
 "531-fsl":strength(4,[d("Squat",0,squat(3,"3-5"),squat(3,"5-6",120),row(2),plank()),d("Bench",1,bench(3,"3-5"),bench(3,"5-6",120),chin(),curl()),d("Deadlift",3,dead(3,"3-5"),rdl(2,"6-8"),front(2,"6-8"),bug()),d("Overhead",5,press(3,"4-6",150),press(3,"6-8"),row(2),curl())]),
 "531-building-the-monolith":strength(4,[d("Squat and press",0,squat(3,"5"),press(3,"5-6",150),chin(3),row(2)),d("Deadlift and bench",2,dead(3,"4-5"),bench(4,"6-8",150),row(3),curl()),d("Squat and upper volume",4,squat(3,"6-8",150),press(3,"8-10"),chin(3),bench(2,"8-10"))]),
 "gzcl-uhf":strength(4,[d("Squat strength",0,squat(3,"4-6"),bench(2,"6-8"),row(2)),d("Bench strength",1,bench(3,"4-6"),press(2),chin()),d("Deadlift strength",2,dead(2,"4-5"),front(2,"6-8"),bug()),d("Upper volume",4,pauseBench(3,"6-8"),row(3),press(2),curl()),d("Lower volume",5,pauseSquat(3,"6-8"),rdl(2),plank())]),
 "greg-nuckols-3x-week":strength(4,[d("Squat focus",0,squat(3,"4-6"),bench(3,"6-8"),row(2)),d("Deadlift focus",2,dead(3,"3-5"),press(3,"6-8"),chin()),d("Bench focus",4,bench(3,"4-6"),pauseSquat(3,"6-8"),row(2),plank())]),
 "greg-nuckols-28-bench":strength(4,[d("Bench volume",0,bench(4,"6-8",150),row(3),press(2),curl()),d("Paused bench",2,pauseBench(3,"4-6"),chin(),row(2)),d("Bench intensity",4,bench(4,"3-5"),press(2,"6-8"),row(2))]),
 "greg-nuckols-28-squat":strength(4,[d("Squat volume",0,squat(4,"6-8",150),rdl(2),plank()),d("Squat technique",2,pauseSquat(3,"4-6"),front(2,"6-8"),bug()),d("Squat intensity",4,squat(4,"3-5"),rdl(2,"8-10"),row(2))]),
 "greg-nuckols-28-deadlift":strength(4,[d("Deadlift strength",0,dead(3,"3-5"),row(3,"6-8"),plank()),d("Hinge technique",2,e("Pause deadlift",3,"4-5",150),front(2,"6-8"),bug()),d("Posterior volume",4,rdl(3,"6-8"),squat(2,"6-8"),row(2))]),
 "sbs-novice-strength":strength(4,[d("Full body A",0,squat(3,"5-8"),bench(3,"5-8"),row(2)),d("Full body B",2,dead(2,"5"),press(3,"6-8"),chin(2,"5-8"),bug()),d("Full body C",4,squat(3,"5-8"),bench(3,"5-8"),row(2),plank())]),
 "bill-starr-5x5":strength(4,[d("Moderate day",0,squat(3,"5"),bench(3,"5"),row(3,"5")),d("Light day",2,squat(2,"5",120),press(2,"5"),dead(2,"5",150)),d("Heavy day",4,squat(3,"4-5"),bench(3,"4-5"),row(3,"5"))]),
 "reg-park-5x5":strength(4,[d("Full body A",0,squat(3,"5"),bench(3,"5"),row(3,"5"),calf()),d("Full body B",2,front(3,"5"),press(3,"5"),dead(2,"5"),plank()),d("Full body C",4,squat(3,"5"),bench(3,"5"),row(3,"5"),curl())]),
 "strong-curves":muscle([d("Glute strength A",0,hip(3),goblet(2),dbbench(2),cableRow(2),bug()),d("Glute strength B",2,dbRdl(3),split(2),bridge(2),pul(2),e("Side-lying hip abduction",2,"12-15",60,"Per side.")),d("Glute strength C",4,hip(3,"10-12"),legpress(2),legcurl(2),e("Dumbbell shoulder press",2,"8-12",90),plank())]),
 "hatch-squat":strength(4,[d("Back squat strength",0,squat(4,"4-6"),front(2,"6-8"),row(2)),d("Front squat technique",2,front(3,"5-6"),pauseSquat(2,"5-6"),plank()),d("Mixed squat volume",4,squat(3,"6-8",150),front(3,"6-8"),bug())]),
 "kettlebell-rite-of-passage":skill([d("Press strength",0,kbPress(3,"5"),kbRow(),swing(3),kbCarry()),d("Easy hinge",1,kbDead(3),kbSquat(2),bug()),d("Press volume",3,kbPress(4,"6-8"),kbRow(),swing(3)),d("Technique and carry",5,e("Kettlebell clean",2,"4-6",120,"Per side; light technical practice."),kbPress(2,"5"),kbSquat(),kbCarry())]),
 "enter-the-kettlebell":skill([d("Hinge and squat",0,kbDead(3),kbSquat(3),kbRow(),kbCarry()),d("Press technique",2,kbPress(2,"5"),kbDead(2),bug()),d("Controlled full body",4,swing(2,"8"),kbSquat(2),kbPress(2,"5"),kbRow())]),
 "recommended-routine":skill([d("Full body A",0,e("Air squat",3,"8-12",75),pushup(),e("Inverted row",3,"6-10",90),bridge(),bug()),d("Full body B",2,e("Split squat",3,"8-12",75,"Per leg."),e("Pike push-up",2,"5-8",90),e("Pull-up (assisted)",3,"4-6",120),bridge(),plank()),d("Full body C",4,e("Air squat",3,"10-15",75),pushup(3),e("Inverted row",3,"8-12",90),e("Hamstring slide (towel)",2,"8-10",90),bug())]),
 "murph-prep":conditioning([d("Easy running and push",0,e("Running",1,"15-25 min",0,"Easy conversational effort."),pushup(3,"6-10"),e("Air squat",3,"10-15",60)),d("Pull and leg endurance",1,e("Pull-up (assisted)",3,"4-8",90),e("Air squat",3,"12-15",60),plank()),d("Controlled intervals",3,e("Run intervals",1,"15-20 min",0,"Alternate short brisk efforts with easy walk/jog recovery."),pushup(3,"6-10"),e("Pull-up (assisted)",2,"4-6",90)),d("Long easy session",5,e("Running",1,"20-30 min",0,"Easy pace or run/walk."),e("Air squat",2,"12-15",60),pushup(2,"6-10"))],"Build running and calisthenics tolerance gradually. Keep repetitions well short of failure and avoid weighted vests or a maximal challenge during this preparation block."),
 "531-triumvirate":strength(4,[d("Squat",0,squat(3,"3-5"),front(3,"6-8"),plank(3)),d("Bench",1,bench(3,"3-5"),row(3,"8-10"),press(2,"8-10")),d("Deadlift",3,dead(3,"3-5"),rdl(3,"6-8"),chin(3)),d("Press",5,press(3,"4-6",150),bench(3,"8-10"),row(3,"8-10"))])
};
export const isLegacyTrackedAlternative=(slug:string)=>Boolean(plans[slug]);
const label="Gym Log original tracking alternative; not the official named program or its loading scheme.";
function phase(plan:Plan,week:number){
 const final=week===plan.weeks-1,midRecovery=plan.weeks>=8&&week===6;
 if(final||midRecovery)return {label:"Recovery",factor:0.65,rpe:5};
 if(plan.style==="skill")return {label:"Technique",factor:1,rpe:6};
 if(plan.style==="conditioning")return {label:"Controlled work",factor:1,rpe:6};
 return {label:week===0?"Foundation":"Build",factor:1,rpe:week===0?6:7};
}
export function getLegacyTrackedAlternative(slug:string):{workouts:ProgramWorkout[];duration:string;progression:string;accuracyNote:string}|undefined{
 const plan=plans[slug];if(!plan)return;
 const workouts=Array.from({length:plan.weeks},(_,week)=>{
  const p=phase(plan,week);
  return plan.days.map(([focus,offset,ex],i)=>{
   const exercises=ex.map(([name,count,target,rest,notes])=>{
    const master=getMasterExercise(name);if(!master)throw Error("Unresolved tracking alternative exercise: "+slug+" / "+name);
    const sets=Math.max(1,Math.ceil(count*p.factor)),timed=/(sec|min)$/.test(target);
    // Keep targets explicit. Longer strength blocks transition from higher to lower reps for priority compound work.
    const m=target.match(/^(\d+)-(\d+)$/),lower=plan.style==="strength"&&plan.weeks>=6&&week>=Math.ceil(plan.weeks/2)&&i>=0&&master.details?.exerciseType==="Compound"&&rest>=150&&m&&Number(m[1])>=3&&Number(m[2])<=8;
    const reps=lower?String(Math.max(2,Number(m![1])-1))+"-"+String(Math.max(3,Number(m![2])-1)):target;
    const restText=rest?rest+" sec":"",effort=plan.style==="skill"?"6":String(p.rpe);
    const targets:SetTarget[]|undefined=timed?undefined:Array.from({length:sets},()=>({type:"normal",reps,load:"",rest:restText,rpe:effort}));
    return writePrescription({name:master.name,sets:String(sets),reps,load:"",rest:restText,notes:[notes,p.label==="Recovery"&&timed?"Reduce duration or intensity as needed.":""].filter(Boolean).join(" "),targets});
   });
   return {day:"Week "+(week+1)+" — Day "+(i+1),focus:p.label+" · "+focus,offsetDays:week*7+offset,guidance:label+" Warm up before loaded or vigorous work; "+(p.label==="Recovery"?"use easier resistance and effort.":"choose resistance that preserves technique and the prescribed effort."),exercises};
  });
 }).flat();
 return {workouts,duration:"Gym Log alternative · "+plan.weeks+" weeks · "+workouts.length+" sessions",progression:plan.progression,accuracyNote:label+" The prior overview is preserved in the catalog source; consult the original coach or publisher for the exact official version."};
}
export const LEGACY_TRACKED_ALTERNATIVE_SLUGS=Object.keys(plans);
