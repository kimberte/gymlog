// Server render smoke tests for all daily challenge screen branches. These
// exercise the markup, not a browser viewport or actual user interaction.
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),ts=require('typescript'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),Module=require('module'),postcss=require('postcss');
const compilerOptions={module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true};
for(const ext of ['.ts','.tsx'])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions}).outputText,f);
const resolve=f=>path.resolve('app/challenge',f);
function loadComponent(name,override={}){
 const file=resolve(name),src=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions}).outputText,req=Module.createRequire(file),exports={};let i=0;
 const useState=val=>{const current=typeof val==='function'?val():val,pos=i++;return [Object.prototype.hasOwnProperty.call(override,pos)?override[pos]:current,()=>{}];};
 new Function('exports','require',src)(exports,s=>s==='react'?{...React,useState}:req(s));return exports.default;
}
const req=Module.createRequire(resolve('DailyChallenge.tsx'));
const {initialProfile}=req('./ChallengePreferences.tsx'),{tailor}=req('../lib/challenge/catalog'),{EMPTY_STATS}=req('../lib/challenge/stats'),{activityTimerKey,timedTarget,createCountdown,startCountdown,advanceCountdown}=req('../lib/challenge/activityTools');
const profile={...initialProfile(),timezone:'America/Toronto'},tasks=tailor(['pushup','squat','plank','march','balance'],profile),day={day:'2027-01-01',title:'Full body boost',tasks,original_tasks:tasks,mask:3,revision:2},data={profile,challenge:day,stats:{...EMPTY_STATS,activities:2,xp:40},availability:'open',estimate:6};
const render=(tab='today',d=data,auth='member')=>renderToStaticMarkup(React.createElement(loadComponent('DailyChallenge.tsx',{0:auth,1:d,4:tab}),{demo:true,preview:true}));
const today=render();assert(today.includes('2 of 5 complete'));assert(today.includes('40 / 100 XP'));assert(today.includes('Open until midnight'));assert.equal((today.match(/class="filled"/g)||[]).length,2);assert.equal((today.match(/class="glc-task(?: checked)?"/g)||[]).length,5);assert.equal((today.match(/youtube\.com\/results/g)||[]).length,5);assert.equal((today.match(/>Start timer<\/button>/g)||[]).length,3);assert(today.indexOf('glc-daily-body')<today.indexOf('glc-summary'));assert(today.includes('aria-label="Leaderboard"'));
assert(render('today',{...data,challenge:{...day,mask:31}}).includes('Daily challenge complete!'));assert(!render('today',{...data,challenge:null,availability:'early'}).includes('Next challenge drops tomorrow'));
assert(render('history').includes('Challenge history'));assert(render('stats').includes('Badges'));assert(render('leaderboard').includes('Join leaderboard'));assert(render('settings').includes('What feels comfortable?'));assert(render('today',{profile:null,stats:EMPTY_STATS,challenge:null,availability:'setup'}).includes('Step 1 of 2'));
assert(render('today',null,'guest').includes('Create free account'));
const finish=renderToStaticMarkup(React.createElement(loadComponent('ChallengePreferences.tsx',{1:1,3:false}),{value:profile,existing:false,busy:false,onSave:()=>{}}));assert(finish.includes('Step 2 of 2'));assert(finish.includes('Join the daily challenge'));assert(!finish.includes('Which version can you comfortably do?'));
const customized=renderToStaticMarkup(React.createElement(loadComponent('ChallengePreferences.tsx',{1:1,3:true}),{value:profile,existing:false,busy:false,onSave:()=>{}}));assert(customized.includes('What feels comfortable?'));assert(customized.includes('Level default · Wall'));
const timer=startCountdown(createCountdown(activityTimerKey(day.day,4,tasks[4]),timedTarget(tasks[4].target)),1000);
const renderActivities=state=>renderToStaticMarkup(React.createElement(loadComponent('ChallengeActivities.tsx',{2:state}),{day,profile,busy:false,onComplete:async()=>true,onSwap:async()=>true}));
assert(renderActivities(timer).includes('Timer running'));assert(renderActivities(timer).includes('Pause'));assert(renderActivities(advanceCountdown(timer,12000)).includes('Start side 2'));
const css=fs.readFileSync('app/challenge/challenge.css','utf8'),parsed=postcss.parse(css);assert(parsed.nodes.length>80);assert(css.includes('@media(max-width:350px)'));assert(css.includes('@media(min-width:680px)'));assert(css.includes('prefers-reduced-motion'));
const componentCss=new Set();for(const f of ['DailyChallenge.tsx','ChallengeActivities.tsx','ChallengePreferences.tsx','ChallengeHistory.tsx'])for(const m of fs.readFileSync(resolve(f),'utf8').matchAll(/\bglc-[a-z][a-z0-9-]+\b/g))componentCss.add(m[0]);
assert.deepEqual([...componentCss].filter(c=>!css.includes('.'+c)),[]);
console.log('Challenge UI render checks passed: progress, task actions, all tabs, both onboarding stages, timer states and scoped responsive CSS selectors.');
