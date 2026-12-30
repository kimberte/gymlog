import type {Activity} from './catalog';
import {validDay} from './schedule';
export type HistoryRow={day:string;title:string;tasks:Activity[];original_tasks:Activity[];mask:number};
export type HistoryPage={rows:HistoryRow[];nextBefore:string|null};
export const HISTORY_PAGE_SIZE=20;
export function historyCutoff(today:string,before:string|null){
 if(!validDay(today)||before!==null&&!validDay(before))return null;
 return before&&before<today?before:today;
}
export function historyPage(rows:HistoryRow[]):HistoryPage{
 const visible=rows.slice(0,HISTORY_PAGE_SIZE);
 return {rows:visible,nextBefore:rows.length>HISTORY_PAGE_SIZE?visible[visible.length-1].day:null};
}
export function historySummary(row:HistoryRow){
 const activities=row.tasks.map((activity,i)=>({activity,done:!!(row.mask&(1<<i)),original:row.original_tasks?.[i]??activity,swapped:(row.original_tasks?.[i]?.id??activity.id)!==activity.id}));
 const completed=activities.filter(a=>a.done).length;
 return {activities,completed,xp:completed*20};
}
