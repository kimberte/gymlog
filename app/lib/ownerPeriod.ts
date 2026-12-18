export type OwnerRange={start:string;end:string};
export const torontoDate=(value:string|Date=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Toronto",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));
export function shiftDate(day:string,n:number){return new Date(Date.parse(day+"T12:00:00Z")+n*86400000).toISOString().slice(0,10)}
export function validDay(day:string){return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+"T12:00:00Z"))&&new Date(day+"T12:00:00Z").toISOString().slice(0,10)===day}
export function inOwnerRange(value:string|null|undefined,range:OwnerRange){if(!value)return false;const d=validDay(value)?value:Number.isFinite(Date.parse(value))?torontoDate(value):"";return d>=range.start&&d<=range.end}
export function ownerRange(preset:string,today:string,from:string="",to:string=""):OwnerRange{
 const end=preset==="yesterday"?shiftDate(today,-1):preset==="custom"&&validDay(to)&&to<=today?to:today;
 const start=preset==="today"||preset==="yesterday"?end:preset==="week"?shiftDate(today,-((new Date(today+"T12:00:00Z").getUTCDay()+6)%7)):preset==="month"?today.slice(0,7)+"-01":preset==="last30"?shiftDate(today,-29):preset==="baseline"?"2026-12-14":preset==="custom"&&validDay(from)?from:shiftDate(today,-6);
 return {start:start<=end?start:end,end};
}
export function rangeFromUrl(url:URL,today=torontoDate()):OwnerRange|null{
 const start=url.searchParams.get("from"),end=url.searchParams.get("to");
 if(!start&&!end)return ownerRange("last7",today);
 return start&&end&&validDay(start)&&validDay(end)&&start<=end&&end<=today?{start,end}:null;
}
// A Toronto midnight can be 04:00 or 05:00 UTC. Calculate each boundary separately for DST.
function midnight(day:string){for(const hour of [4,5]){const t=new Date(day+"T"+String(hour).padStart(2,"0")+":00:00Z");const local=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Toronto",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(t);if(local==="00:00"&&torontoDate(t)===day)return t.toISOString()}throw Error("Date boundary unavailable")}
export function ownerRangeBounds(range:OwnerRange){return {from:midnight(range.start),until:midnight(shiftDate(range.end,1))}}

export const ownerRangeQuery=(range:OwnerRange)=>new URLSearchParams({from:range.start,to:range.end}).toString();
export const sameOwnerRange=(a:OwnerRange|null|undefined,b:OwnerRange)=>!!a&&a.start===b.start&&a.end===b.end;
export function ownerAccountActivity(account:{created:string;emailConfirmedAt?:string|null;lastSignIn?:string|null},range:OwnerRange){return [account.created,account.emailConfirmedAt,account.lastSignIn].some(value=>inOwnerRange(value,range))}
export function ownerClosureActivity(record:{requestedAt:string;deletedAt:string|null;billingStoppedAt:string|null},range:OwnerRange){return [record.requestedAt,record.deletedAt,record.billingStoppedAt].some(value=>inOwnerRange(value,range))}
