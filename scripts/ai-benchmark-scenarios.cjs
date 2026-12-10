const base={goal:"Strength",level:"Intermediate",equipment:"Full gym",weeks:4,days:3,minutes:60,instructions:"",source:""};
const allCases=[
 {id:"strength-01",input:{...base,instructions:"Improve bench press, squat and deadlift. Train on nonconsecutive days. Include balanced accessories and stay within 60 minutes including warm-up."}},
 {id:"powerbuilding-01",input:{...base,level:"Advanced",days:5,instructions:"Powerbuilding for strength and size. Two deadlifts per week, one conventional and one variation. Squat twice per week and bench press twice per week. No leg press. Avoid consecutive heavy lower-body days. Include back, shoulder and arm training. Keep workouts within 60 minutes including warm-up."}},
 {id:"dumbbells-01",input:{...base,goal:"Hypertrophy",equipment:"Dumbbells",days:4,minutes:45,instructions:"Only dumbbells and a bench; no barbell, cable, rack or machines. Upper/lower split. Balanced muscle growth, including hamstrings and calves."}},
 {id:"bodyweight-01",input:{...base,goal:"General fitness",level:"Beginner",equipment:"Bodyweight",days:3,minutes:30,instructions:"Complete beginner, floor space only, no pull-up bar or other equipment. Simple full-body workouts with recovery between days."}},
 {id:"yoga-01",input:{...base,goal:"Yoga",level:"Beginner",equipment:"Bodyweight",days:3,minutes:30,instructions:"Gentle beginner yoga, no inversions or extreme poses. Include comfortable holds, breathing and mobility, not loaded strength exercises."}},
 {id:"endurance-01",input:{...base,goal:"Endurance",level:"Beginner",equipment:"Full gym",days:3,minutes:30,instructions:"Improve aerobic fitness with treadmill walking and stationary cycling. Keep most work conversational, include warm-up and cooldown. No high-intensity sprinting."}}
];
const comparisonCases=[...allCases,{id:"custom-flat-bench",input:{...base,goal:"Hypertrophy",equipment:"Custom equipment",availableEquipment:["dumbbells","bench"],days:3,minutes:45,instructions:"Only dumbbells and a flat bench. No incline bench, pull-up bar, bands, cables, barbells or machines. Full body with balanced muscle growth."}},{id:"custom-bands-only",input:{...base,goal:"General fitness",level:"Beginner",equipment:"Custom equipment",availableEquipment:["resistance bands"],days:3,minutes:30,instructions:"Only resistance bands and floor space. No bench, dumbbells, rack, pull-up bar or cable machine. Simple repeatable workouts."}}];

const additionalCases=[
 {id:"pilates-mat-01",input:{...base,goal:"Pilates",level:"Beginner",equipment:"Custom equipment",availableEquipment:["mat"],weeks:4,days:3,minutes:30,instructions:"Beginner mat Pilates with controlled breathing, trunk stability and hip mobility. No reformer or equipment other than a mat."}},
 {id:"mobility-01",input:{...base,goal:"Mobility",level:"Beginner",equipment:"Bodyweight",weeks:1,days:3,minutes:20,instructions:"Gentle whole-body mobility with emphasis on hips, ankles, thoracic rotation and shoulders. Comfortable ranges only."}},
 {id:"strength-8week",input:{...base,level:"Advanced",weeks:8,days:4,minutes:60,instructions:"Improve bench press and squat. Balanced strength program with adequate rest, controlled submaximal effort and a planned recovery week."}},
 {id:"custom-db-floor",input:{...base,goal:"Hypertrophy",level:"Intermediate",equipment:"Custom equipment",availableEquipment:["dumbbells"],weeks:1,days:3,minutes:30,instructions:"Only dumbbells and floor space. No bench, cable, machines, barbell or rack. Full body muscle building."}}
];
const initialCases=[...comparisonCases,...additionalCases];

const make=(id,goal,level,equipment,weeks,days,minutes,instructions,availableEquipment)=>({id,input:{...base,goal,level,equipment,weeks,days,minutes,instructions,...(availableEquipment?{availableEquipment}:{})}});
const futureCases=[
 make("bands-anchor-01","General fitness","Beginner","Custom equipment",1,3,30,"Resistance bands and a secure adjustable-height band anchor only. Simple full-body training with one day of recovery between workouts.",["resistance bands","band anchor"]),
 make("barbell-no-rack","Strength","Intermediate","Custom equipment",1,3,30,"Barbell and floor space only. No bench or rack. Strength work with safe floor-start exercises.",["barbell"]),
 make("pilates-floor-only","Pilates","Beginner","Custom equipment",1,2,20,"Floor space and mat only. Easy Pilates with controlled breathing and basic stability.",["mat"]),
 make("home-kettlebell","Strength","Intermediate","Custom equipment",1,3,30,"One kettlebell only. Balanced full-body strength and controlled technique; no jumps or overhead ballistic movements.",["kettlebells"]),
 make("strength-2day","Strength","Intermediate","Full gym",4,2,45,"Two full-body strength days. Prioritize squat and bench press; leave at least two recovery days between workouts."),
 make("strength-3day","Strength","Beginner","Full gym",2,3,45,"Simple novice full-body strength, easy effort, no maximal attempts."),
 make("strength-12week","Strength","Advanced","Full gym",12,4,75,"Submaximal strength block emphasizing squat, bench press and deadlift. Include easier recovery weeks."),
 make("strength-bench2","Strength","Intermediate","Full gym",4,4,45,"Bench press twice per week and balanced back training. Avoid high-fatigue lower-body accessories."),
 make("strength-deadlift2","Strength","Advanced","Full gym",4,4,60,"Deadlift twice per week, one conventional and one variation, on nonconsecutive days."),
 make("strength-squat2","Strength","Intermediate","Full gym",4,3,45,"Squat twice per week, avoid consecutive heavy lower-body sessions."),
 make("strength-no-legpress","Strength","Intermediate","Full gym",1,3,45,"No leg press. Full-body strength and controlled technique."),
 make("strength-home-rack","Strength","Intermediate","Custom equipment",4,3,60,"Barbell, rack and flat bench. No machines or cables. Balanced basic barbell strength.",["barbell","rack","bench"]),
 make("hypertrophy-ppl","Hypertrophy","Intermediate","Full gym",4,6,60,"Push pull legs twice weekly. Balanced muscle growth without forced failure."),
 make("hypertrophy-upperlower","Hypertrophy","Intermediate","Full gym",4,4,45,"Upper/lower split, balanced chest, back, quads, hamstrings and calves."),
 make("hypertrophy-2day","Hypertrophy","Beginner","Full gym",4,2,30,"Two short full-body gym sessions; simple exercises and repeatable technique."),
 make("hypertrophy-back","Hypertrophy","Advanced","Full gym",4,4,60,"Back and rear-delt emphasis while maintaining other major muscle groups."),
 make("hypertrophy-glutes","Hypertrophy","Intermediate","Full gym",4,3,45,"Glute emphasis with knee-dominant and hip-dominant exercises, balanced upper-body work."),
 make("hypertrophy-machines","Hypertrophy","Beginner","Full gym",2,3,45,"Prefer simple resistance machines. Avoid complex barbell lifts."),
 make("hypertrophy-db8","Hypertrophy","Intermediate","Dumbbells",8,4,45,"Dumbbells and adjustable bench. Upper/lower split and rep progression."),
 make("hypertrophy-20min","Hypertrophy","Intermediate","Full gym",1,3,20,"Very short full-body sessions; prioritize useful work within the time cap."),
 make("powerbuilding-4day","Strength","Advanced","Full gym",4,4,60,"Powerbuilding with bench twice weekly and squat and deadlift once each. Balanced accessories."),
 make("powerbuilding-3day","Strength","Intermediate","Full gym",4,3,45,"Three days of powerbuilding, no maximal attempts, moderate accessory volume."),
 make("powerbuilding-home","Strength","Intermediate","Custom equipment",4,4,60,"Powerbuilding with barbell, rack, adjustable bench and dumbbells; no machines.",["barbell","rack","adjustable bench","dumbbells"]),
 make("powerbuilding-8week","Strength","Advanced","Full gym",8,4,75,"Strength and size block with recovery weeks, bench and squat emphasis."),
 make("fitness-2day","General fitness","Beginner","Bodyweight",2,2,20,"Two easy full-body sessions without equipment; include comfortable recovery days."),
 make("fitness-gym-first","General fitness","Beginner","Full gym",1,3,30,"First week in the gym. Simple movements, conservative dose and easy technique."),
 make("fitness-bands","General fitness","Intermediate","Resistance bands",4,3,30,"No anchor available. Use self-supported bands and bodyweight."),
 make("fitness-fullgym","General fitness","Intermediate","Full gym",4,3,45,"Balanced full-body fitness, include moderate conditioning if time permits."),
 make("fitness-limited","General fitness","Beginner","Custom equipment",1,3,20,"Only a mat and light dumbbells. Simple comfortable full-body movements.",["mat","dumbbells"]),
 make("calisthenics-pullup","General fitness","Intermediate","Custom equipment",4,3,45,"Bodyweight and pull-up bar. Balanced pushing and pulling with no forced failure.",["pull-up bar"]),
 make("calisthenics-floor","General fitness","Intermediate","Bodyweight",4,3,30,"Floor-only calisthenics with no bar or furniture; controlled tempo and easy regressions."),
 make("calisthenics-beginner","General fitness","Beginner","Custom equipment",2,3,30,"Beginner bodyweight with a mat and pull-up bar. Choose realistic entry-level pulling work.",["mat","pull-up bar"]),
 make("endurance-bike","Endurance","Beginner","Custom equipment",4,3,30,"Stationary cycling at conversational effort with warm-up and cooldown.",["stationary bike"]),
 make("endurance-walk","Endurance","Beginner","Bodyweight",4,3,30,"Easy outdoor walking only, gradually increase duration if comfortable."),
 make("endurance-row","Endurance","Intermediate","Custom equipment",4,3,30,"Rowing machine only. Mostly steady moderate work, with gradual warm-up and cooldown.",["rowing machine"]),
 make("endurance-mixed","Endurance","Intermediate","Full gym",4,4,45,"Mix cycling and treadmill walking or jogging; maintain mostly conversational work."),
 make("pilates-2day","Pilates","Beginner","Bodyweight",4,2,30,"Two mat Pilates sessions focusing on breathing and hip control."),
 make("pilates-intermediate","Pilates","Intermediate","Custom equipment",4,3,45,"Mat Pilates with controlled spine, hip and shoulder stability, no reformer.",["mat"]),
 make("pilates-20min","Pilates","Beginner","Custom equipment",1,3,20,"Short beginner mat routines, simple transitions and no advanced holds.",["mat"]),
 make("yoga-restorative","Yoga","Beginner","Custom equipment",4,3,30,"Gentle yoga with mat only, comfortable holds and relaxed breathing.",["mat"]),
 make("yoga-standing","Yoga","Intermediate","Bodyweight",2,3,30,"Standing balance and mobility flow, no advanced inversions."),
 make("yoga-short","Yoga","Beginner","Bodyweight",1,3,20,"Short gentle morning flow, comfortable mobility and a restful ending."),
 make("mobility-hips","Mobility","Beginner","Bodyweight",2,3,20,"Gentle hip and ankle mobility, no forcing painful ranges."),
 make("mobility-desk","Mobility","Beginner","Bodyweight",1,3,20,"Shoulder, thoracic and hip mobility after desk work."),
 make("mobility-full","Mobility","Intermediate","Custom equipment",4,3,30,"Full-body mobility with mat and foam roller; no painful end ranges.",["mat","foam roller"]),
 make("complex-short-strength","Strength","Intermediate","Full gym",1,3,20,"Bench press twice per week, keep sessions short and prioritize required lifts."),
 make("complex-equipment","Hypertrophy","Intermediate","Custom equipment",4,4,45,"Only dumbbells and adjustable bench; balanced hypertrophy and no cable or barbell movements.",["dumbbells","adjustable bench"]),
 make("complex-exclusion","Strength","Intermediate","Full gym",2,3,45,"No deadlifts. Squat and bench press once per week. Balanced accessories.")
];
const scenarios=[...initialCases,...futureCases];
if(scenarios.length!==60||new Set(scenarios.map(c=>c.id)).size!==60)throw Error("Benchmark bank must contain exactly 60 unique scenarios.");
module.exports={scenarios};
