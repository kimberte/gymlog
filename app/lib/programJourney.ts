// Only catalog identifiers belong in funnel events. Never include auth URLs or user data.
const slugPattern = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
export function validDate(value:string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const stamp = Date.parse(value+"T12:00:00Z");
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10)===value;
}
export function programTarget(slug:string,start:string,collection="") {
  const q=new URLSearchParams({start});
  if(slugPattern.test(collection)) q.set("collection",collection);
  return "/import-template/"+encodeURIComponent(slug)+"?"+q.toString();
}
export function readTarget(path:string) {
  const match=/^\/import-template\/([a-z0-9_-]+)\?([^#]*)$/i.exec(path);
  if(!match || !slugPattern.test(match[1]))return null;
  const q=new URLSearchParams(match[2]), start=q.get("start")||"", collection=q.get("collection")||"";
  if(!validDate(start))return null;
  return {slug:match[1],start,collection:slugPattern.test(collection)?collection:""};
}
export function dimensions(slug:string,collection="") {
  return {program_slug:slug,...(slugPattern.test(collection)?{program_collection:collection}:{})};
}
export function rememberCollection(slug:string,collection:string){
  try{
    if(slugPattern.test(slug)&&slugPattern.test(collection))
      sessionStorage.setItem("gl-program-source",JSON.stringify({slug,collection,time:Date.now()}));
  }catch{}
}
export function collectionFor(slug:string){
  try{
    const source=JSON.parse(sessionStorage.getItem("gl-program-source")||"null");
    if(source?.slug===slug && Date.now()-source.time<1800000 && slugPattern.test(source.collection))return String(source.collection);
  }catch{}
  return "";
}

// A single import shares an identifier across its sessions. Keep attribution on device.
export function recordImport(batch:string,slug:string,collection:string,firstId:string){
  try{sessionStorage.setItem("gl-open-session",firstId)}catch{}
  try{localStorage.setItem("gl-program:"+batch,JSON.stringify(dimensions(slug,collection)))}catch{}
}
export function firstCompletion(id:string,send:(params:ReturnType<typeof dimensions>)=>boolean){
  try{
    const match=/^program_(\d+_[a-f0-9]+)_\d+$/.exec(id);
    if(!match)return;
    const key="gl-program:"+match[1];
    const data=JSON.parse(localStorage.getItem(key)||"null");
    if(typeof data?.program_slug==="string" && slugPattern.test(data.program_slug)
      && send(dimensions(data.program_slug,data.program_collection)))localStorage.removeItem(key);
  }catch{}
}
