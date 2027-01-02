const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),path=require('node:path');
const cache=new Map();function load(file){const key=path.resolve(file);if(cache.has(key))return cache.get(key);const m={exports:{}};cache.set(key,m.exports);const js=ts.transpileModule(fs.readFileSync(key,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;new Function('exports','module','require',js)(m.exports,m,s=>s.startsWith('.')?load(path.resolve(path.dirname(key),s+'.ts')):require(s));cache.set(key,m.exports);return m.exports;}
const {CATALOG,DEFAULT,LEVELS,EQUIPMENT,LIMITS,activityDisplayName,eligible,eligibleReplacement,compatible,replacementOptions,adjustmentLabel,alternatives,tailor,estimateMinutes,validPreference,validFamilies}=load('app/lib/challenge/catalog.ts');
const {draftSchedule,isDraft,dateKey,editableFrom,validDay,validZone,addDays}=load('app/lib/challenge/schedule.ts');
const {BADGES,EMPTY_STATS}=load('app/lib/challenge/stats.ts');
assert(CATALOG.length*LEVELS.length>=100);assert.equal(new Set(CATALOG.map(f=>f.id)).size,CATALOG.length);
assert(validDay('2028-02-29'));assert(!validDay('2027-02-29'));assert(validZone('America/Toronto'));assert(!validZone('Invalid/Zone'));
assert.deepEqual(dateKey(new Date('2027-01-01T09:59:59Z'),'America/Toronto'),{day:'2027-01-01',hour:4});
assert.deepEqual(dateKey(new Date('2027-01-01T10:00:00Z'),'America/Toronto'),{day:'2027-01-01',hour:5});
assert.deepEqual(dateKey(new Date('2027-01-02T05:00:00Z'),'America/Toronto'),{day:'2027-01-02',hour:0});
assert.deepEqual(dateKey(new Date('2027-03-14T09:00:00Z'),'America/Toronto'),{day:'2027-03-14',hour:5});
assert.deepEqual(dateKey(new Date('2027-11-07T10:00:00Z'),'America/Toronto'),{day:'2027-11-07',hour:5});
assert.equal(editableFrom(new Date('2027-01-01T10:00:00Z')),'2027-01-03');
assert(!validFamilies(['squat','squat','plank','march','chest']));assert(!validPreference({...DEFAULT,excluded:CATALOG.map(f=>f.id)}));assert(!validPreference({...DEFAULT,equipment:['full_gym']}));
let scenarios=0;const rows=draftSchedule('2027-01-01',90,12345);assert.equal(rows.length,90);assert.equal(rows[89].day,addDays(rows[0].day,89));assert(rows.every(d=>d.status==='draft'&&isDraft(d)));assert.equal(new Set(rows.map(d=>d.families.slice().sort().join(','))).size,90);
for(const level of LEVELS)for(let mask=0;mask<2**EQUIPMENT.length;mask++)for(let flags=0;flags<2**LIMITS.length;flags++){
 const p={...DEFAULT,level,equipment:EQUIPMENT.filter((_,i)=>mask&(1<<i)),limits:LIMITS.filter((_,i)=>flags&(1<<i))};if(!validPreference(p))continue;
 for(const d of rows){const activities=tailor(d.families,p);assert.equal(activities.length,5,JSON.stringify({d,p}));assert.equal(new Set(activities.map(a=>a.family)).size,5);assert(activities.every(a=>eligible(a,p)));assert(estimateMinutes(activities)>=5&&estimateMinutes(activities)<=10);assert(alternatives(p,activities.map(x=>x.family)).every(a=>eligible(a,p)&&!activities.some(x=>x.family===a.family)));scenarios++;}
}
const restricted={...DEFAULT,level:'intermediate',limits:['floor','jumping'],excluded:['squat','burpee','pullup']};assert(validPreference(restricted));assert(tailor(['squat','burpee','pullup','pushup','plank'],restricted).every(a=>eligible(a,restricted)));
assert(BADGES.every(b=>!b.earned(EMPTY_STATS)));assert(BADGES[0].earned({...EMPTY_STATS,fullDays:1}));assert(BADGES[1].earned({...EMPTY_STATS,bestStreak:7}));
console.log(`Challenge validation passed: ${CATALOG.length} families, ${CATALOG.length*4}+ variants, 90 unique draft days, ${scenarios.toLocaleString()} level/equipment/limitation/day cases; time zone, DST, eligibility, replacement and badge checks.`);

const {normalizeCapabilities,capabilityDefaults,effectiveCapabilities,GENERAL_CAPABILITIES,validCapabilities,CAPABILITY_QUESTIONS}=load('app/lib/challenge/capabilities.ts');
const {historyCutoff,historyPage,historySummary}=load('app/lib/challenge/history.ts');
assert(!validCapabilities({pushup:'impossible'}));assert(!validCapabilities({madeUp:'full'}));assert.deepEqual(normalizeCapabilities({}),{});assert.equal(capabilityDefaults('beginner').pushup,'wall');assert.equal(capabilityDefaults('expert').pushup,'full');assert.equal(effectiveCapabilities('expert',{pushup:'wall'}).pushup,'wall');assert.equal(effectiveCapabilities('expert',{}).plank,'full');
const profile=(level,capabilities,equipment=[])=>({...DEFAULT,level,equipment,capabilities:normalizeCapabilities(capabilities)});
const wall=profile('expert',{pushup:'wall',floor:'no',impact:'low',squat:'chair',plank:'wall',lunge:'supported'});
assert.equal(compatible('pushup',wall).ability.mode,'wall');assert.equal(compatible('squat',wall).ability.mode,'chair');assert.equal(compatible('plank',wall).ability.mode,'wall');
assert.equal(compatible('pushup',profile('beginner',GENERAL_CAPABILITIES)).ability.mode,'full');
assert(!compatible('pullup',profile('expert',GENERAL_CAPABILITIES)));assert(!compatible('pullup',profile('expert',{pullup:'assisted'},['pullup_bar'])));
assert.equal(compatible('pullup',profile('beginner',{pullup:'assisted'},['pullup_bar','bands'])).ability.mode,'assisted');
assert.equal(compatible('pullup',profile('beginner',{pullup:'full'},['pullup_bar'])).ability.mode,'full');
assert(!compatible('pushup',profile('expert',{pushup:'avoid'})));assert(!compatible('squat',profile('expert',{squat:'avoid'})));
assert(!compatible('stepback',profile('expert',{lunge:'avoid'})));assert(!compatible('plank',profile('expert',{plank:'avoid'})));
assert(!compatible('balance',profile('expert',{balance:'avoid'})));
assert(alternatives(wall,[]).every(a=>!a.equipment.length&&!a.limits.includes('floor')&&!a.limits.includes('jumping')));
const full=profile('advanced',GENERAL_CAPABILITIES),assigned=tailor(['pushup','squat','plank','march','chest'],full),choices=replacementOptions(full,assigned,0);
assert(choices.length<=8);assert(choices.some(a=>a.family==='pushup'&&a.ability.mode==='knee'));assert(choices.every(a=>a.id!==assigned[0].id&&eligibleReplacement(a,full,assigned[0])&&!assigned.slice(1).some(t=>t.family===a.family)));
let capabilityScenarios=0;
const capsCases=[{},GENERAL_CAPABILITIES,{pushup:'wall',squat:'chair',lunge:'supported',plank:'wall',pullup:'avoid',floor:'no',impact:'low',balance:'supported'},{pushup:'avoid',squat:'avoid',lunge:'avoid',plank:'avoid',pullup:'avoid',floor:'no',impact:'low',balance:'avoid'},...CAPABILITY_QUESTIONS.flatMap(q=>q.options.map(([mode])=>({...GENERAL_CAPABILITIES,[q.key]:mode})))];
for(const level of LEVELS)for(const c of capsCases)for(const kit of [[],['bands'],['pullup_bar'],['dumbbells'],['bands','pullup_bar','dumbbells']]){
 const p=profile(level,c,kit);if(!validPreference(p))continue;
 for(const d of rows.slice(0,10)){const tasks=tailor(d.families,p);assert.equal(tasks.length,5);assert.equal(new Set(tasks.map(a=>a.family)).size,5);assert(tasks.every(a=>eligible(a,p)));assert(estimateMinutes(tasks)>=5&&estimateMinutes(tasks)<=10);
 for(let i=0;i<5;i++){const replacements=replacementOptions(p,tasks,i);assert(replacements.length<=8);assert(replacements.every(a=>eligibleReplacement(a,p,tasks[i])&&a.id!==tasks[i].id&&!tasks.some((t,j)=>j!==i&&t.family===a.family)));}capabilityScenarios++;}
}
const swapped=[...assigned];swapped[0]=choices[0];const record={day:'2026-12-29',title:'Sample',tasks:swapped,original_tasks:assigned,mask:5};
const summary=historySummary(record);assert.equal(summary.completed,2);assert.equal(summary.xp,40);assert(summary.activities[0].done&&summary.activities[0].swapped);assert.equal(summary.activities[0].original.id,assigned[0].id);assert(!summary.activities[1].done&&!summary.activities[1].swapped);
assert.equal(historyCutoff('2026-12-30',null),'2026-12-30');assert.equal(historyCutoff('2026-12-30','2027-01-01'),'2026-12-30');assert.equal(historyCutoff('2026-12-30','2026-12-01'),'2026-12-01');assert.equal(historyCutoff('2026-12-30','2026-02-30'),null);assert.equal(historyPage([record]).nextBefore,null);
const records=Array.from({length:21},(_,i)=>({...record,day:addDays('2026-12-29',-i)}));assert.equal(historyPage(records).rows.length,20);assert.equal(historyPage(records).nextBefore,records[19].day);
console.log(`Capability and history QA passed: ${capabilityScenarios.toLocaleString()} additional assignment/swap scenarios, individual movement targets, bodyweight defaults, equipment exclusions, XP and history pagination.`);

const beginner=profile('beginner',{}),expert=profile('expert',{}),families=['pushup','squat','plank','march','chest'];
const beginnerDay=tailor(families,beginner),expertDay=tailor(families,expert);
assert.equal(beginnerDay[0].ability.mode,'wall');assert.equal(expertDay[0].ability.mode,'full');
assert.equal(beginnerDay[1].ability.mode,'chair');assert.equal(expertDay[1].ability.mode,'full');
assert.equal(beginnerDay[2].ability.mode,'wall');assert.equal(expertDay[2].ability.mode,'full');
const upgrade=replacementOptions(beginner,beginnerDay,0).find(a=>a.ability?.mode==='incline');assert(upgrade);assert.equal(adjustmentLabel(beginnerDay[0],upgrade),'Harder');
const easier=replacementOptions(expert,expertDay,0).find(a=>a.ability?.mode==='knee');assert(easier);assert.equal(adjustmentLabel(expertDay[0],easier),'Easier');
assert(replacementOptions(beginner,beginnerDay,3).some(a=>a.family==='march'&&adjustmentLabel(beginnerDay[3],a)==='Harder'));
assert(replacementOptions(expert,expertDay,3).some(a=>a.family==='march'&&adjustmentLabel(expertDay[3],a)==='Easier'));
const hardLimit=profile('beginner',{pushup:'wall',floor:'no',impact:'low'}),limitedDay=tailor(families,hardLimit);
assert(replacementOptions(hardLimit,limitedDay,0).every(a=>!a.limits.includes('floor')&&(!a.ability||a.ability.key!=='pushup'||a.ability.mode==='wall')));
assert(!eligibleReplacement(upgrade,hardLimit,limitedDay[0]));
assert(replacementOptions(beginner,beginnerDay,0).every(a=>a.equipment.length===0));
assert.equal(tailor(families,beginner)[0].id,beginnerDay[0].id); // a daily swap never alters future defaults.
assert.equal(effectiveCapabilities('expert',{pushup:'wall'}).pushup,'wall'); // overrides survive a level change.
console.log('Level-default, optional-override and reversible easier/harder daily adjustment QA passed.');

const {timedTarget,exerciseHowToUrl,activityTimerKey,createCountdown,startCountdown,advanceCountdown,pauseCountdown,resetCountdown,countdownDisplay,timerBlocksAnother}=load('app/lib/challenge/activityTools.ts');
let timedVariants=0,repVariants=0;
for(const family of CATALOG)for(const level of LEVELS)for(const activity of family.options[level]){
 const target=timedTarget(activity.target),expected=/\bsec\b|\bmin\b/.test(activity.target);
 assert.equal(!!target,expected,activity.target);
 if(target){assert.equal(target.seconds,Number.parseInt(activity.target));assert.equal(target.sides,activity.target.includes('per side')?2:1);timedVariants++;}
 else repVariants++;
 const url=new URL(exerciseHowToUrl(activity));assert.equal(url.origin,'https://www.youtube.com');assert.equal(url.pathname,'/results');const query=url.searchParams.get('search_query');assert(query.includes('exercise proper form tutorial'));assert.equal(query.includes('bodyweight no gym equipment'),activity.equipment.length===0);
 assert(!/\b(machine|cable|smith|leg press|leg extension|lat pulldown|barbell)\b/i.test(activity.name),activity.name);assert(activity.equipment.every(e=>EQUIPMENT.includes(e)));
}
assert.equal(timedTarget('15 controlled reps'),null);assert.equal(timedTarget('5 per side'),null);assert.equal(timedTarget('0 sec'),null);assert.equal(timedTarget('9999 sec'),null);assert.deepEqual(timedTarget('1 minute per side'),{seconds:60,sides:2});
assert.equal(countdownDisplay(15001),'00:16');assert.equal(countdownDisplay(60000),'01:00');assert.equal(countdownDisplay(0),'00:00');
const time=100000,baseTimer=createCountdown('sample',{seconds:15,sides:1});
assert.equal(baseTimer.phase,'ready');assert(!timerBlocksAnother(baseTimer));
let timer=startCountdown(baseTimer,time);assert.equal(timer.deadline,time+15000);assert(timerBlocksAnother(timer));
timer=advanceCountdown(timer,time+4500);assert.equal(timer.remainingMs,10500);timer=pauseCountdown(timer,time+5000);assert.equal(timer.remainingMs,10000);assert.equal(timer.phase,'paused');assert(timerBlocksAnother(timer));
assert.deepEqual(advanceCountdown(timer,time+50000),timer);timer=startCountdown(timer,time+60000);assert.equal(timer.deadline,time+70000);
assert.equal(advanceCountdown(timer,time+69999).phase,'running');timer=advanceCountdown(timer,time+74000);assert.equal(timer.phase,'done');assert.equal(timer.remainingMs,0);assert(!timerBlocksAnother(timer));assert.deepEqual(resetCountdown(timer),baseTimer);
let bilateral=startCountdown(createCountdown('balance',{seconds:10,sides:2}),time);
bilateral=advanceCountdown(bilateral,time+60000);assert.equal(bilateral.phase,'between');assert.equal(bilateral.side,2);assert.equal(bilateral.remainingMs,10000);assert(timerBlocksAnother(bilateral));
assert.deepEqual(advanceCountdown(bilateral,time+90000),bilateral);bilateral=startCountdown(bilateral,time+100000);assert.equal(bilateral.deadline,time+110000);assert.equal(advanceCountdown(bilateral,time+110000).phase,'done');
assert.equal(resetCountdown(bilateral).side,1);assert.equal(pauseCountdown(startCountdown(baseTimer,time),time+15001).phase,'done');
const task=beginnerDay[2];assert.notEqual(activityTimerKey('2027-01-01',2,task),activityTimerKey('2027-01-02',2,task));assert.notEqual(activityTimerKey('2027-01-01',2,task),activityTimerKey('2027-01-01',3,task));assert.notEqual(activityTimerKey('2027-01-01',2,task),activityTimerKey('2027-01-01',2,{...task,target:'30 sec'}));
console.log(`Activity tools QA passed: ${timedVariants} timed variants use exact duration, ${repVariants} rep variants hide timers; YouTube variation URLs, pause/resume, background elapsed time, two-side transitions and reset checked.`);

// Guard the bodyweight promise across all challenge levels, all eligible variants, and swaps.
for(const level of LEVELS){
 const p={...DEFAULT,level};
 for(const family of CATALOG){const activity=compatible(family.id,p);if(activity)assert.equal(activity.equipment.length,0,activity.name);}
 for(const d of rows){const tasks=tailor(d.families,p);assert(tasks.every(a=>!a.equipment.length));for(let i=0;i<tasks.length;i++)assert(replacementOptions(p,tasks,i).every(a=>!a.equipment.length));}
}
const legacySeated={...compatible('seated-leg',DEFAULT),name:'Seated leg extension'};
assert.equal(activityDisplayName(legacySeated),'Seated knee straightening (no weights)');
assert(new URL(exerciseHowToUrl(legacySeated)).searchParams.get('search_query').includes('from a chair no weights'));
assert.equal(activityDisplayName({...compatible('calf',DEFAULT),name:'Seated calf raise'}),'Seated heel raise (no weights)');
console.log('Equipment audit passed: all catalog variants, all bodyweight levels and swaps, optional equipment allowlist, legacy exercise labels and how-to searches.');

// Production scheduler integration: internal Vercel Cron GET uses its dedicated secret,
// while POST retains the original credential for a safe transition.
const workerCrons=JSON.parse(fs.readFileSync('vercel.json','utf8')).crons;
for(const route of ['deliver','deliver-push']){
 const endpoint='/api/trainer-notifications/'+route;
 assert(workerCrons.some(job=>job.path===endpoint&&job.schedule==='* * * * *'));
 const source=fs.readFileSync('app'+endpoint+'/route.ts','utf8');
 assert(source.includes('GET(request:Request){return deliver(request,process.env.CRON_SECRET);}')&&source.includes('POST(request:Request){return deliver(request,process.env.COACH_NOTIFICATION_WORKER_SECRET);}')&&source.includes('timingSafeEqual(provided,expected)'));
}
console.log('Notification cron configuration and separate worker authentication verified.');

const {reminderWindow,incompleteReminder,noticeReceiptChannel,noticeEmailKey,noticePushTag}=load('app/lib/challenge/noticeCopy.ts');
assert(!reminderWindow(16));assert(reminderWindow(17));assert(reminderWindow(20));assert(!reminderWindow(21));assert(!reminderWindow(0));
assert(incompleteReminder('reminder',0).body.includes('still open'));assert(incompleteReminder('reminder',3).body.includes('3 of 5'));assert(incompleteReminder('reminder',3).body.includes('2 to go'));
assert.equal(noticeEmailKey('test','2027-01-01','drop'),'challenge-test-2027-01-01');assert.notEqual(noticeEmailKey('test','2027-01-01','drop'),noticeEmailKey('test','2027-01-01','reminder'));
assert.notEqual(noticePushTag('2027-01-01','drop'),noticePushTag('2027-01-01','reminder'));assert.equal(noticeReceiptChannel('push','reminder'),'reminder_push');assert.equal(noticeReceiptChannel('email','drop'),'email');
console.log('Evening reminder window, copy and independent daily delivery keys verified.');

const {AVATAR_COUNT,CREW,isAvatarIndex,avatarIndex,dailyRivals,raceBoard,playerLevel,badgeProgress}=load('app/lib/challenge/game.ts');
assert.equal(AVATAR_COUNT,16);assert.equal(new Set(CREW.map(r=>r.avatar)).size,16);
for(let i=0;i<16;i++){assert(isAvatarIndex(i));assert.equal(avatarIndex(i,'sample'),i);}assert(!isAvatarIndex(16));assert(!isAvatarIndex(-1));assert(!isAvatarIndex('2'));
assert.deepEqual(dailyRivals('2027-01-02',16),dailyRivals('2027-01-02',16));
const lineup=dailyRivals('2027-01-02',5);assert.equal(lineup.length,7);assert.equal(new Set(lineup.map(r=>r.avatar)).size,7);
assert.notDeepEqual(lineup.map(r=>r.name),dailyRivals('2027-01-03',5).map(r=>r.name));
for(let hour=5;hour<=23;hour++){const now=dailyRivals('2027-01-02',hour);const prev=dailyRivals('2027-01-02',hour-1);for(let i=0;i<now.length;i++){assert(now[i].virtual===true);assert(now[i].completed>=prev[i].completed);assert(now[i].completed>=0&&now[i].completed<=5);assert.equal(now[i].xp,now[i].completed*20);}}
const race=raceBoard('2027-01-02',17,3,8);assert.equal(race.length,8);assert.equal(race.filter(r=>r.virtual).length,7);assert.equal(race.find(r=>!r.virtual).xp,60);assert.equal(race.find(r=>!r.virtual).avatar,8);assert.deepEqual(playerLevel(0),{level:1,progress:0,remaining:500});assert.deepEqual(playerLevel(500),{level:2,progress:0,remaining:500});assert.deepEqual(badgeProgress('first',{...EMPTY_STATS,fullDays:2}),[1,1]);
console.log('Deterministic rotating virtual rival race, progress, player avatar and XP level checks passed.');
