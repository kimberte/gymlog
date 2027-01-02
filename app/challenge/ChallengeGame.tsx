import {BADGES,type Stats} from '../lib/challenge/stats';
import {badgeProgress,dailyRivals,playerLevel,raceBoard,LEVEL_XP} from '../lib/challenge/game';
import ChallengeAvatar from './ChallengeAvatar';
import ChallengeIcon from './ChallengeIcon';

export function PlayerProgress({stats,onAvatar,avatar}:{stats:Stats;onAvatar:()=>void;avatar:number}){
 const {level,progress,remaining}=playerLevel(stats.xp);
 return <section className="glc-player-progress" aria-label="Player level">
  <button type="button" className="glc-player-edit" onClick={onAvatar} aria-label="Change your challenge avatar"><ChallengeAvatar index={avatar}/><span>Change avatar</span></button>
  <div className="glc-player-level"><div className="glc-level-meta"><strong>Level {level}</strong><small>{remaining} XP to level {level+1}</small></div><div className="glc-level-track" role="progressbar" aria-label="Progress to next player level" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={LEVEL_XP}><span style={{width:(progress/LEVEL_XP*100)+'%'}}/></div></div>
 </section>;
}

export function CrewTeaser({day,hour,onRace}:{day:string;hour:number;onRace:()=>void}){
 const crew=dailyRivals(day,hour).slice(0,3);
 return <button className="glc-crew-teaser" type="button" onClick={onRace}>
  <span className="glc-crew-stack" aria-hidden="true">{crew.map(r=><ChallengeAvatar key={r.name} index={r.avatar}/>)}</span>
  <span className="glc-crew-teaser-copy"><strong>Race the Challenge Crew</strong><small>Today's virtual rivals</small></span><ChallengeIcon name="chevron"/>
 </button>;
}

export function RivalRace({day,hour,done,avatar}:{day:string;hour:number;done:number;avatar:number}){
 const rows=raceBoard(day,hour,done,avatar),me=rows.find(r=>!r.virtual)!;
 return <section className="glc-panel glc-race">
  <header className="glc-race-head"><div><span className="glc-race-label">Daily race</span><h2>Challenge Crew</h2><p>Race today's virtual rivals. Their simulated scores update as the day goes on.</p></div><div className="glc-race-trophy" aria-hidden="true">🏆</div></header>
  <div className="glc-race-personal"><div><small>Your race rank</small><strong>#{me.rank}</strong></div><div><small>Your daily XP</small><strong>{me.xp}<span> / 100</span></strong></div><div><small>Moves done</small><strong>{done}<span> / 5</span></strong></div></div>
  <div className="glc-race-list" aria-label="Daily virtual rival rankings">{rows.map(r=><div key={r.virtual?'crew-'+r.name:'player'} className={'glc-race-row'+(!r.virtual?' is-you':'')}>
   <span className={'glc-rank-number rank-'+Math.min(4,r.rank)}>#{r.rank}</span><ChallengeAvatar index={r.avatar}/>
   <div className="glc-race-name"><strong>{r.name}</strong><small>{r.virtual?'Virtual rival':'Your actual progress'}</small></div>
   <div className="glc-race-score"><strong>{r.xp} XP</strong><div className="glc-race-dots" aria-label={r.completed+' of 5 moves'}>{Array.from({length:5},(_,i)=><span key={i} data-done={i<r.completed||undefined}/>)}</div></div>
  </div>)}</div>
  <p className="glc-race-note">A fresh fictional crew each day. Race results don't affect your community rank, XP or badges.</p>
 </section>;
}

export function BadgeCollection({stats}:{stats:Stats}){
 return <section className="glc-panel glc-badge-panel">
  <header><h2>Badge collection</h2><small>{BADGES.filter(b=>b.earned(stats)).length} of {BADGES.length} earned</small></header>
  <div className="glc-badges">{BADGES.map(b=>{const [current,target]=badgeProgress(b.id,stats),earned=b.earned(stats);return <article key={b.id} className={earned?'earned':''} data-medal={b.id}>
   <span className="glc-badge-icon" aria-hidden="true">{b.icon}</span><strong>{b.name}</strong><small>{b.description}</small>
   <div className="glc-badge-track" aria-hidden="true"><span style={{width:current/target*100+'%'}}/></div><span className="glc-badge-status">{earned?'Earned':current+' / '+target}</span>
  </article>;})}</div>
 </section>;
}
