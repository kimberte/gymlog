import type {Stats} from './stats';
export const AVATAR_COUNT=16;
export const LEVEL_XP=500;
export const CREW=[
 {name:'Blaze',avatar:0},{name:'Rook',avatar:1},{name:'Nova',avatar:2},{name:'Atlas',avatar:3},
 {name:'Sunny',avatar:4},{name:'Aster',avatar:5},{name:'Orbit',avatar:6},{name:'Silver',avatar:7},
 {name:'Jett',avatar:8},{name:'Sapphire',avatar:9},{name:'Rally',avatar:10},{name:'Dash',avatar:11},
 {name:'Scout',avatar:12},{name:'Bear',avatar:13},{name:'Poppy',avatar:14},{name:'Ace',avatar:15}
] as const;
export function isAvatarIndex(value:unknown):value is number{return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<AVATAR_COUNT;}
function hash(value:string){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
export function avatarIndex(chosen:unknown,seed:string){return isAvatarIndex(chosen)?chosen:hash(seed||'gym-log')%AVATAR_COUNT;}
function rng(seed:string){let n=hash(seed)||1;return()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296;};}
export function playerLevel(xp:number){const total=Math.max(0,Math.floor(xp||0)),progress=total%LEVEL_XP;return {level:Math.floor(total/LEVEL_XP)+1,progress,remaining:LEVEL_XP-progress};}
export type RaceRival={name:string;avatar:number;completed:number;xp:number;virtual:true};
export type RacePlayer={name:'You';avatar:number;completed:number;xp:number;virtual:false};
export type RaceEntry=(RaceRival|RacePlayer)&{rank:number};
// Fictional crew: stable lineup for a given date, simulated activity milestones which
// only increase through the day. This never reads or writes community leaderboard rows.
export function dailyRivals(day:string,hour:number):RaceRival[]{
 const random=rng(day+'-crew-lineup'),pool=[...CREW];
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 return pool.slice(0,7).map(member=>{
  const roll=rng(day+'-'+member.name+'-race'),target=2+Math.floor(roll()*4);
  // Stagger the virtual crew's effort throughout the day, with some early starters.
  const start=5+Math.floor(roll()*9),span=3+Math.floor(roll()*8);
  const times=Array.from({length:target},(_,i)=>Math.min(23,start+Math.floor(i*span/Math.max(1,target-1))));
  const completed=times.filter(t=>t<=hour).length;
  return {...member,completed,xp:completed*20,virtual:true};
 });
}
export function raceBoard(day:string,hour:number,completed:number,avatar:number):RaceEntry[]{
 const count=Math.min(5,Math.max(0,Math.floor(completed||0)));
 const player:RacePlayer={name:'You',avatar,completed:count,xp:count*20,virtual:false};
 const sorted:[RaceRival|RacePlayer,...(RaceRival|RacePlayer)[]]=[player,...dailyRivals(day,hour)];
 sorted.sort((a,b)=>b.xp-a.xp||Number(a.virtual)-Number(b.virtual)||a.name.localeCompare(b.name));
 let previous=-1,rank=0;
 return sorted.map((row,i)=>{if(row.xp!==previous){rank=i+1;previous=row.xp;}return {...row,rank};});
}
export function badgeProgress(id:string,s:Stats):[number,number]{
 const targets:Record<string,[number,number]>={first:[s.fullDays,1],fire:[s.bestStreak,7],century:[s.activities,100],unstoppable:[s.bestStreak,30],perfect:[s.perfectWeeks,1],champion:[s.fullDays,100]};
 const [current,target]=targets[id]??[0,1];return [Math.min(current,target),target];
}
