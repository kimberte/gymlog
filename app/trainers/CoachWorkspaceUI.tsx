"use client";
import {useState, type ReactNode} from "react";
import AppNavIcon from "../components/AppNavIcon";
export type CoachView="overview"|"calendar"|"programming"|"programs"|"clients"|"messages"|"settings";
const tabs:[CoachView,string][]=[["overview","Overview"],["calendar","Calendar"],["programming","Assigned workouts"],["programs","Build workouts"],["clients","Clients"],["messages","Messages"],["settings","Settings"]];
export function CoachWorkspaceTabs({view,onChange,unread=0}:{view:CoachView;onChange:(view:CoachView)=>void;unread?:number}){
 const [collapsed,setCollapsed]=useState<boolean|null>(null);
 return <nav className="trainer-tabs coach-workspace-nav" data-collapsed={collapsed===null?"auto":String(collapsed)} aria-label="Coach workspace sections">
  <div className="coach-nav-heading"><span>Trainer Studio</span><button type="button" className="coach-nav-toggle" aria-label="Toggle sidebar width" title="Toggle sidebar width" onClick={()=>setCollapsed(current=>!(current??(window.innerWidth<1280)))}><span aria-hidden="true">↔</span></button></div>
  {tabs.map(([key,label])=><button key={key} type="button" className={view===key?"active":""} aria-current={view===key?"page":undefined} aria-label={key==="messages"&&unread>0?label+", "+unread+" unread":label} title={label} onClick={()=>onChange(key)}><AppNavIcon view={key} className="coach-nav-icon"/><span className="coach-nav-label">{label}</span>{key==="messages"&&unread>0&&<span className="coach-unread-badge" aria-hidden="true">{unread>99?"99+":unread}</span>}</button>)}
 </nav>;
}
export function CoachWorkspaceStats({items}:{items:{label:string;value:ReactNode;detail:string}[]}){return <div className="trainer-stats">{items.map(item=><div key={item.label}><span>{item.label}</span><strong>{item.value}</strong><small>{item.detail}</small></div>)}</div>;}
export function CoachAssignedModal({count,onClose}:{count:number|null;onClose:()=>void}){if(count===null)return null;return <div role="presentation" style={{position:"fixed",inset:0,zIndex:13000,background:"rgba(0,0,0,.65)",display:"grid",placeItems:"center",padding:20}} onClick={onClose}><div role="dialog" aria-modal="true" aria-label="Workouts assigned" onClick={e=>e.stopPropagation()} style={{width:"min(100%,400px)",background:"var(--surface,#202126)",border:"1px solid rgba(255,107,34,.35)",borderRadius:18,padding:26,textAlign:"center",boxShadow:"0 16px 50px #0008"}}><div style={{fontSize:38,color:"#35bd7b"}}>✓</div><h2 style={{margin:"8px 0"}}>Assigned</h2><p>{count} workout{count===1?"":"s"} assigned. Your client can review {count===1?"it":"them"} in Gym Log.</p><button type="button" className="trainer-action" onClick={onClose}>Done</button></div></div>;}
