"use client";
import {useState, type ReactNode} from "react";
export type CoachView="overview"|"calendar"|"programming"|"programs"|"clients"|"messages"|"settings";
const tabs:[CoachView,string][]=[["overview","Overview"],["calendar","Calendar"],["programming","Assigned workouts"],["programs","Build workouts"],["clients","Clients"],["messages","Messages"],["settings","Settings"]];
function CoachNavIcon({view}:{view:CoachView}){
 const artwork:Record<CoachView,ReactNode>={
  overview:<><rect x="3" y="3" width="7" height="9" rx="1.4"/><rect x="14" y="3" width="7" height="5" rx="1.4"/><rect x="14" y="12" width="7" height="9" rx="1.4"/><rect x="3" y="16" width="7" height="5" rx="1.4"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 17h2"/></>,
  programming:<><path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8.5 14 2.5 2.5 5-5"/></>,
  programs:<><path d="M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="m16 5 3 3M9 15l-1 4 4-1 9-9a2.1 2.1 0 0 0-3-3z"/></>,
  clients:<><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-4-4M16 3.2a4 4 0 0 1 0 7.6"/><circle cx="9.5" cy="7" r="4"/></>,
  messages:<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H12a9 9 0 0 1-3.8-.8L3 21l1.8-5.2A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5ZM8.5 11.5h.01m4 0h.01m4 0h.01"/>,
  settings:<><path d="M10 3h4l.7 2.7 2 .9L19 5l2 3.5-2 2 .1 2.3 2 2.1-2 3.5-2.5-.7-2 .9L14 21h-4l-.7-2.4-2-.9-2.5.7-2-3.5 2-2.1.1-2.3-2-2L5 5l2.3 1.6 2-.9z"/><circle cx="12" cy="12" r="3"/></>
 };
 return <svg className="coach-nav-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{artwork[view]}</svg>;
}
export function CoachWorkspaceTabs({view,onChange,unread=0}:{view:CoachView;onChange:(view:CoachView)=>void;unread?:number}){
 const [collapsed,setCollapsed]=useState<boolean|null>(null);
 return <nav className="trainer-tabs coach-workspace-nav" data-collapsed={collapsed===null?"auto":String(collapsed)} aria-label="Coach workspace sections">
  <div className="coach-nav-heading"><span>Trainer Studio</span><button type="button" className="coach-nav-toggle" aria-label="Toggle sidebar width" title="Toggle sidebar width" onClick={()=>setCollapsed(current=>!(current??(window.innerWidth<1280)))}><span aria-hidden="true">↔</span></button></div>
  {tabs.map(([key,label])=><button key={key} type="button" className={view===key?"active":""} aria-current={view===key?"page":undefined} aria-label={key==="messages"&&unread>0?label+", "+unread+" unread":label} title={label} onClick={()=>onChange(key)}><CoachNavIcon view={key}/><span className="coach-nav-label">{label}</span>{key==="messages"&&unread>0&&<span className="coach-unread-badge" aria-hidden="true">{unread>99?"99+":unread}</span>}</button>)}
 </nav>;
}
export function CoachWorkspaceStats({items}:{items:{label:string;value:ReactNode;detail:string}[]}){return <div className="trainer-stats">{items.map(item=><div key={item.label}><span>{item.label}</span><strong>{item.value}</strong><small>{item.detail}</small></div>)}</div>;}
export function CoachAssignedModal({count,onClose}:{count:number|null;onClose:()=>void}){if(count===null)return null;return <div role="presentation" style={{position:"fixed",inset:0,zIndex:13000,background:"rgba(0,0,0,.65)",display:"grid",placeItems:"center",padding:20}} onClick={onClose}><div role="dialog" aria-modal="true" aria-label="Workouts assigned" onClick={e=>e.stopPropagation()} style={{width:"min(100%,400px)",background:"var(--surface,#202126)",border:"1px solid rgba(255,107,34,.35)",borderRadius:18,padding:26,textAlign:"center",boxShadow:"0 16px 50px #0008"}}><div style={{fontSize:38,color:"#35bd7b"}}>✓</div><h2 style={{margin:"8px 0"}}>Assigned</h2><p>{count} workout{count===1?"":"s"} assigned. Your client can review {count===1?"it":"them"} in Gym Log.</p><button type="button" className="trainer-action" onClick={onClose}>Done</button></div></div>;}
