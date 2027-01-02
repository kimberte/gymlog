'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {supabase} from '../lib/supabaseClient';
import {alternatives,tailor,estimateMinutes,replacementOptions,type Activity} from '../lib/challenge/catalog';
import ChallengePreferences,{type Profile,initialProfile} from './ChallengePreferences';
import ChallengeHistory from './ChallengeHistory';
import ChallengeActivities from './ChallengeActivities';
import ChallengeIcon from './ChallengeIcon';
import ChallengeLanding from './ChallengeLanding';
import {FIRST_CHALLENGE_DAY,FIRST_CHALLENGE_LABEL} from '../lib/challenge/launch';
import type {HistoryRow} from '../lib/challenge/history';
import {EMPTY_STATS,type Stats} from '../lib/challenge/stats';
import {avatarIndex,playerLevel} from '../lib/challenge/game';
import {dateKey} from '../lib/challenge/schedule';
import ChallengeAvatar from './ChallengeAvatar';
import {BadgeCollection,CrewTeaser,PlayerProgress,RivalRace} from './ChallengeGame';
import {GymIcon} from '../components/GymIcon';
import {challengeFetch} from '../lib/challenge/client';
type Result={profile:Profile|null;challenge:{day:string;title:string;tasks:Activity[];original_tasks:Activity[];mask:number;revision:number}|null;stats:Stats;availability:string;day?:string;estimate?:number;alternatives?:Activity[]};
type Board={rank:number;alias:string;xp:number;full_days:number;best_streak:number;avatar?:number|null};
const capitalize=(s:string)=>s[0].toUpperCase()+s.slice(1);
const sampleFamilies=['pushup','squat','plank','march','chest'];
const demoDay='2027-01-01';
function demoHistory(profile:Profile):HistoryRow[]{
 const rows=[{day:'2026-12-31',title:'Everyday strength',families:['squat','pushup','plank','march','chest'],mask:31},{day:'2026-12-30',title:'Move and reset',families:['march','stepback','plank','balance','chest'],mask:7},{day:'2026-12-29',title:'Five small wins',families:sampleFamilies,mask:31}];
 return rows.map(row=>{const original_tasks=tailor(row.families,profile),tasks=[...original_tasks];if(row.mask===7){const replacement=replacementOptions(profile,tasks,1)[0];if(replacement)tasks[1]=replacement;}return {day:row.day,title:row.title,mask:row.mask,tasks,original_tasks};});
}
function demoState(profile:Profile,previous?:Result|null):Result {
 const tasks=previous?.challenge?.tasks??tailor(sampleFamilies,profile),challenge={day:demoDay,title:'Full body boost',tasks,original_tasks:previous?.challenge?.original_tasks??tasks,mask:previous?.challenge?.mask??0,revision:previous?.challenge?.revision??0};
 const activities=tasks.filter((_,i)=>challenge.mask&(1<<i)).length;
 return {profile,challenge,day:demoDay,availability:'open',estimate:estimateMinutes(tasks),stats:{...EMPTY_STATS,activities:13+activities,xp:(13+activities)*20,activeDays:3+(activities>0?1:0),fullDays:2+(activities===5?1:0),currentStreak:activities===5?2:1,bestStreak:activities===5?2:1},alternatives:alternatives(profile,tasks.map(a=>a.family))};
}
export default function DailyChallenge({demo=false,preview=false,newYear=false,launchNotice=false}:{demo?:boolean;preview?:boolean;newYear?:boolean;launchNotice?:boolean}){
 const [auth,setAuth]=useState<'loading'|'guest'|'member'>(demo?'member':'loading'),[data,setData]=useState<Result|null>(demo?{profile:null,challenge:null,stats:EMPTY_STATS,availability:'setup'}:null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[tab,setTab]=useState<'today'|'history'|'stats'|'leaderboard'|'settings'>('today'),[period,setPeriod]=useState('week'),[board,setBoard]=useState<Board[]>([]),[boardLoading,setBoardLoading]=useState(false),[authId,setAuthId]=useState<string|null>(null);const activeId=useRef<string|null>(null);
 const refresh=useCallback(async()=>{if(demo)return;const expected=activeId.current;try{const response=await challengeFetch<Result>('/api/challenge');if(expected===activeId.current){setData(response);setError('');}}catch(e){if(expected===activeId.current)setError((e as Error).message);}},[demo]);
 useEffect(()=>{if(demo)return;let active=true;const apply=(user:{id:string;email_confirmed_at?:string|null}|null|undefined)=>{if(active){const id=user?.email_confirmed_at?user.id:null;if(id!==activeId.current){activeId.current=id;setAuthId(id);setData(null);setError('');setBoard([]);setTab('today');}setAuth(id?'member':'guest');}};;const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>apply(s?.user));supabase.auth.getSession().then(({data})=>apply(data.session?.user)).catch(()=>apply(null));return()=>{active=false;subscription.unsubscribe();};},[demo]);
 useEffect(()=>{if(demo||auth!=='member')return;void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},60000);return()=>clearInterval(timer);},[auth,authId,refresh,demo]);
 useEffect(()=>{if(demo||auth!=='member'||tab!=='leaderboard')return;let active=true;setBoardLoading(true);setBoard([]);challengeFetch<{rows:Board[]}>('/api/challenge?leaderboard='+period).then(result=>{if(active)setBoard(result.rows)}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setBoardLoading(false)});return()=>{active=false;};},[auth,authId,tab,period,demo]);
 async function submit(body:unknown){if(busy)return false;if(demo){const b=body as {action:string;profile:Profile;slot:number;done:boolean;activityId:string};if(b.action==='profile'){setData(demoState(b.profile,data));return true;}if(data?.profile&&data.challenge){const day={...data.challenge,tasks:[...data.challenge.tasks],revision:data.challenge.revision+1};if(b.action==='complete')day.mask=b.done?day.mask|(1<<b.slot):day.mask&~(1<<b.slot);else if(b.action==='swap'){const activity=replacementOptions(data.profile,day.tasks,b.slot).find(a=>a.id===b.activityId);if(!activity)return false;day.tasks[b.slot]=activity;}setData(demoState(data.profile,{...data,challenge:day}));return true;}return false;}const expected=activeId.current;setBusy(true);setError('');try{const result=await challengeFetch<Result>('/api/challenge',body);if(expected!==activeId.current)return false;setData(result);return true;}catch(e){if(expected===activeId.current)setError((e as Error).message);return false;}finally{setBusy(false);}}
 const stats=data?.stats??EMPTY_STATS,day=data?.challenge,done=day?.tasks.filter((_,i)=>day.mask&(1<<i)).length??0;
 const avatar=avatarIndex(data?.profile?.avatar,data?.profile?.alias??'gym-log'),level=playerLevel(stats.xp).level;
 const hour=demo?14:data?.profile?dateKey(new Date(),data.profile.timezone).hour:0;
 const openAvatar=()=>setTab('settings');
 return <main className="glc-shell glc-game">
  <header className="glc-top">
   <div className="glc-title-row"><h1>{auth==='member'?'Daily Challenge':'Daily Fitness Challenge'}</h1><span className="glc-beta" title="Beta — work in progress">Beta</span></div>
   <Link className="glc-back" href="/"><ChallengeIcon name="back"/> Calendar</Link>
  </header>
  {preview&&<div className="glc-preview-banner">
   <span>{demo?'Demo · progress is not saved':'Owner-only preview'}</span>
   <div>{demo?<><button type="button" onClick={()=>{setData({profile:null,challenge:null,stats:EMPTY_STATS,availability:'setup'});setTab('today');setError('');}}>Reset</button><Link href="/challenge">Account preview</Link></>:<Link href="/challenge?demo=1">Interactive demo</Link>}</div>
  </div>}
  {auth!=='member'?<ChallengeLanding newYear={newYear} launchNotice={launchNotice}/>:<>
    {error&&<div className="glc-error" role="alert"><span>{error}</span><button onClick={refresh}>Refresh</button></div>}
    {!data&&!error&&<div className="glc-panel glc-empty" role="status">Loading your daily challenge…</div>}
    {data&&!data.profile&&<ChallengePreferences value={initialProfile()} existing={false} busy={busy} onSave={p=>void submit({action:'profile',profile:p})}/>}
    {data?.profile&&<>
     <nav className="glc-tabs" aria-label="Challenge sections">
      {([['today','Today','Today'],['history','History','History'],['stats','Stats','Stats'],['leaderboard','Leaderboard','Ranks'],['settings','Settings','Settings']] as const).map(([v,label,short])=><button type="button" key={v} aria-label={label} aria-current={tab===v?'page':undefined} onClick={()=>{setTab(v);setError('');}}><span className="glc-tab-full">{label}</span><span className="glc-tab-short" aria-hidden="true">{short}</span></button>)}
     </nav>
     {tab==='today'&&<>
      {day?<section className="glc-panel glc-daily">
       <div className="glc-daily-head">
        <div className="glc-today-label"><span>{new Intl.DateTimeFormat('en',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(day.day+'T12:00:00Z'))}</span><span className="glc-open-status">{done===5?'Completed':'Open until midnight'}</span></div>
        <div className="glc-mission-title"><div><span className="glc-mission-kicker">Today's quest</span><h2>{day.title}</h2><p className="glc-day-meta">{capitalize(data.profile.level)} <span>·</span> {data.estimate??7} min <span>·</span> {day.tasks.some(a=>a.equipment.length)?'Equipment included':'Bodyweight'}</p></div><button type="button" className="glc-mission-avatar" aria-label="Change your challenge avatar" onClick={openAvatar}><ChallengeAvatar index={avatar}/><span>LVL {level}</span></button></div>
        <div className="glc-progress-meta"><strong>{done} of 5 complete</strong><span><span aria-hidden="true">⚡</span> {done*20} / 100 XP</span></div>
        <div className="glc-progress" role="progressbar" aria-label="Daily completion" aria-valuemin={0} aria-valuemax={5} aria-valuenow={done}>{Array.from({length:5},(_,i)=><span key={i} className={i<done?'filled':''}/>)}</div>
       </div>
       <div className="glc-daily-body">
        <ChallengeActivities key={(authId??'demo')+':'+day.day} day={day} profile={data.profile} busy={busy} onComplete={(slot,checked)=>submit({action:'complete',day:day.day,slot,revision:day.revision,done:checked})} onSwap={(slot,activityId)=>submit({action:'swap',day:day.day,slot,revision:day.revision,activityId})}/>
        {done===5?<div className="glc-success" role="status"><span aria-hidden="true">🏆</span><div><strong>Daily challenge complete!</strong><p>+100 XP · Daily win earned. See you tomorrow!</p></div></div>:<p className="glc-honesty">Check off each activity after you finish. Swap or skip anything that feels unsuitable.</p>}
       </div>
      </section>:<section className="glc-panel glc-empty">
       <h2>{data.day&&data.day<FIRST_CHALLENGE_DAY?`First challenge drops ${FIRST_CHALLENGE_LABEL}`:data.availability==='early'?'Next challenge drops at 5 AM':'No challenge available today'}</h2>
       <p>{data.day&&data.day<FIRST_CHALLENGE_DAY?'Your first daily five unlocks at 5 AM in your selected time zone. You can set up your preferences now.':data.availability==='early'?'Come back after 5 AM in your selected time zone.':'Check back tomorrow for a fresh challenge.'}</p>
      </section>}
      <div className="glc-metrics glc-summary" aria-label="Your challenge stats">
       <article><span className="glc-stat-token streak" aria-hidden="true">🔥</span><small>Current streak</small><strong>{stats.currentStreak}<span> {stats.currentStreak===1?'day':'days'}</span></strong></article>
       <article><span className="glc-stat-token xp" aria-hidden="true">⚡</span><small>Total XP</small><strong>{stats.xp.toLocaleString()}</strong></article>
       <article><span className="glc-stat-token wins" aria-hidden="true">🏆</span><small>Daily wins</small><strong>{stats.fullDays}</strong></article>
      </div>
      <PlayerProgress stats={stats} avatar={avatar} onAvatar={openAvatar}/>
      {day&&<CrewTeaser day={day.day} hour={hour} onRace={()=>setTab('leaderboard')}/>}
      {day&&data.availability!=='early'&&<p className="glc-next">Next challenge drops tomorrow at <strong>5 AM</strong>.</p>}
     </>}
     {tab==='history'&&<ChallengeHistory key={authId??'demo'} demoRows={demo?demoHistory(data.profile):undefined}/>}
     {tab==='stats'&&<>
      <section className="glc-panel glc-stats">
       <div className="glc-stats-title"><div><h2>Your stats</h2><p>Every small win adds up.</p></div><ChallengeAvatar index={avatar}/></div><PlayerProgress stats={stats} avatar={avatar} onAvatar={openAvatar}/>
       <div className="glc-metrics glc-stats-metrics">
        <article><small>Total XP</small><strong>{stats.xp.toLocaleString()}</strong></article>
        <article><small>Activities</small><strong>{stats.activities.toLocaleString()}</strong></article>
        <article><small>Daily wins</small><strong>{stats.fullDays}</strong></article>
        <article><small>Active days</small><strong>{stats.activeDays}</strong></article>
        <article><small>Longest streak</small><strong>{stats.bestStreak}<span> days</span></strong></article>
        <article><small>Current streak</small><strong>{stats.currentStreak}<span> days</span></strong></article>
       </div>
      </section>
      <BadgeCollection stats={stats}/>
     </>}
     {tab==='leaderboard'&&<>
     {day?<RivalRace day={day.day} hour={hour} done={done} avatar={avatar}/>:<section className="glc-panel glc-empty"><h2>Daily Crew race</h2><p>The virtual race opens when your daily challenge drops.</p></section>}
     <section className="glc-panel glc-community-board">
      <div className="glc-community-title"><div><h2>Community rankings</h2><p>Real members only · same XP for every fitness level.</p></div><span aria-hidden="true"><GymIcon name="star" size={25}/></span></div>
      <div className="glc-period" aria-label="Leaderboard period">{([['week','Week'],['month','Month'],['all','All time'],['streak','Streak']] as const).map(([v,label])=><button type="button" key={v} aria-pressed={period===v} onClick={()=>setPeriod(v)}>{label}</button>)}</div>
      {!data.profile.public_rank&&<div className="glc-private-notice"><span>Your scores are private.</span><button className="glc-link" onClick={()=>setTab('settings')}>Join leaderboard</button></div>}
      {boardLoading?<div className="glc-empty" role="status">Loading scores…</div>:board.length===0?<div className="glc-empty"><strong>No community scores yet</strong><p>Join the leaderboard to make your real progress count here.</p></div>:<div className="glc-board">{board.map(r=><div key={r.alias}><strong>#{r.rank}</strong><span className="glc-board-player"><ChallengeAvatar index={r.avatar} seed={r.alias}/><span>{r.alias}</span></span><small>{r.full_days} wins</small><b>{period==='streak'?`${r.best_streak} days`:`${r.xp.toLocaleString()} XP`}</b></div>)}</div>}
     </section></>}
     {tab==='settings'&&<ChallengePreferences key="settings" value={data.profile} existing busy={busy} onSave={async p=>{if(await submit({action:'profile',profile:p}))setTab('today');}}/>}
    </>}
  </>}
  <footer className="glc-footer">Move at your own pace. Stop if a movement causes pain or discomfort. Challenge progress is separate from your workout calendar.</footer>
 </main>;
}
