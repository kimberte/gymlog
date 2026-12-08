import type {ReactNode} from "react";
export type AppNavIconName="overview"|"calendar"|"programming"|"programs"|"clients"|"messages"|"settings"|"progress"|"library"|"coaching"|"trainers"|"community"|"exercises"|"tools"|"blog"|"welcome"|"help"|"ai";
export default function AppNavIcon({view,className}:{view:AppNavIconName;className?:string}){
 const artwork:Record<AppNavIconName,ReactNode>={
  ai:<><path d="M12 2 14.4 8.6 21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2zM19 2v5M16.5 4.5h5"/></>,
  overview:<><rect x="3" y="3" width="7" height="9" rx="1.4"/><rect x="14" y="3" width="7" height="5" rx="1.4"/><rect x="14" y="12" width="7" height="9" rx="1.4"/><rect x="3" y="16" width="7" height="5" rx="1.4"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 17h2"/></>,
  programming:<><path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8.5 14 2.5 2.5 5-5"/></>,
  programs:<><path d="M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="m16 5 3 3M9 15l-1 4 4-1 9-9a2.1 2.1 0 0 0-3-3z"/></>,
  clients:<><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-4-4M16 3.2a4 4 0 0 1 0 7.6"/><circle cx="9.5" cy="7" r="4"/></>,
  messages:<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H12a9 9 0 0 1-3.8-.8L3 21l1.8-5.2A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5ZM8.5 11.5h.01m4 0h.01m4 0h.01"/>,
  settings:<><path d="M10 3h4l.7 2.7 2 .9L19 5l2 3.5-2 2 .1 2.3 2 2.1-2 3.5-2.5-.7-2 .9L14 21h-4l-.7-2.4-2-.9-2.5.7-2-3.5 2-2.1.1-2.3-2-2L5 5l2.3 1.6 2-.9z"/><circle cx="12" cy="12" r="3"/></>,
  progress:<><path d="M3 3v18h18M7 15l5-5 4 4 5-7M17 7h4v4"/></>,
  library:<><rect x="3" y="3" width="7" height="18" rx="1.5"/><path d="M6 7h1M6 17h1M13 3h3v18h-3zM19 4l3 16"/></>,
  coaching:<><circle cx="9" cy="7" r="3.5"/><path d="M2.5 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M16 10l2 2 4-5"/></>,
  trainers:<><path d="M3 10l9-5 9 5-9 5zM6 12v5c3 3 9 3 12 0v-5M21 10v7"/></>,
  community:<><circle cx="12" cy="6.5" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3M4 5a3 3 0 0 0 0 6M20 5a3 3 0 0 1 0 6M2 19v-2a4 4 0 0 1 2-3.5M22 19v-2a4 4 0 0 0-2-3.5"/></>,
  exercises:<><path d="M7 12h10M5 8h2v8H5zM17 8h2v8h-2zM2 10h3v4H2zM19 10h3v4h-3z"/></>,
  tools:<><path d="M9 3h6M12 3v3M19 8l2-2"/><circle cx="12" cy="14" r="8"/><path d="M12 10v4l3 2"/></>,
  blog:<><path d="M4 3h12v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 7h4v12a2 2 0 0 1-2 2h-4M7 7h6M7 11h6M7 15h4"/></>,
  welcome:<><path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/></>,
  help:<><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2.5-3 4M12 17h.01"/></>
 };
 return <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{artwork[view]}</svg>;
}
