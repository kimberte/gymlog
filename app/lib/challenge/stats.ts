export type Stats={activities:number;xp:number;fullDays:number;activeDays:number;currentStreak:number;bestStreak:number;perfectWeeks:number};
export const EMPTY_STATS:Stats={activities:0,xp:0,fullDays:0,activeDays:0,currentStreak:0,bestStreak:0,perfectWeeks:0};
export const BADGES=[
 {id:'first',name:'First victory',icon:'🏅',description:'Complete your first daily challenge',earned:(s:Stats)=>s.fullDays>=1},
 {id:'fire',name:'On fire',icon:'🔥',description:'Complete 7 consecutive days',earned:(s:Stats)=>s.bestStreak>=7},
 {id:'century',name:'Century club',icon:'⚡',description:'Complete 100 activities',earned:(s:Stats)=>s.activities>=100},
 {id:'unstoppable',name:'Unstoppable',icon:'💎',description:'Complete 30 consecutive days',earned:(s:Stats)=>s.bestStreak>=30},
 {id:'perfect',name:'Perfect week',icon:'✨',description:'Complete all seven days in a calendar week',earned:(s:Stats)=>s.perfectWeeks>=1},
 {id:'champion',name:'Challenge champion',icon:'🏆',description:'Complete 100 daily challenges',earned:(s:Stats)=>s.fullDays>=100},
];
