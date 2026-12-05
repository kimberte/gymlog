"use client";
import {useEffect,useState,useRef,type FormEvent} from "react";
import Link from "next/link";
import {supabase} from "../lib/supabaseClient";
import "../trainers/trainer-dashboard.css";
const endpoint="/api/founder/support-email";
export default function SupportAdmin(){
 const [access,setAccess]=useState<"checking"|"signedout"|"denied"|"ready"|"error">("checking");
 const [sender,setSender]=useState(""),[replyTo,setReplyTo]=useState(""),[to,setTo]=useState(""),[subject,setSubject]=useState(""),[message,setMessage]=useState("");
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[emailId,setEmailId]=useState(""),[delivery,setDelivery]=useState("");
 const active=useRef(false), sending=useRef(false);
 async function api(path=endpoint,init:RequestInit={}){
  const {data}=await supabase.auth.getSession();
  if(!data.session?.access_token)throw Error("Sign in first.");
  const headers=new Headers(init.headers);headers.set("Authorization","Bearer "+data.session.access_token);
  return fetch(path,{...init,cache:"no-store",headers});
 }
 useEffect(()=>{
  active.current=true;
  const check=async()=>{
   try{
    const {data}=await supabase.auth.getSession();if(!active.current)return;
    if(!data.session){setAccess("signedout");return;}
    const res=await api(),result=await res.json();
    if(!active.current)return;
    if(res.status===403){setAccess("denied");return;}
    if(!res.ok){setNotice(result.error||"Email service unavailable.");setAccess("error");return;}
    setSender(result.from);setReplyTo(result.replyTo);setAccess("ready");
   }catch{if(active.current){setNotice("Unable to check access. Refresh to try again.");setAccess("error");}}
  };
  void check();
  const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT"){setAccess("signedout");setTo("");setSubject("");setMessage("");setEmailId("");setDelivery("");}});
  return()=>{active.current=false;subscription.unsubscribe();};
 },[]);
 async function send(e:FormEvent){
  e.preventDefault();if(sending.current||access!=="ready")return;
  if(!window.confirm("Send this email to "+to.trim()+" from "+sender+"?"))return;
  sending.current=true;setBusy(true);setNotice("");setEmailId("");setDelivery("");
  try{
   const res=await api(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({to,subject,message})});
   const data=await res.json();if(!res.ok)throw Error(data.error||"Email not accepted.");
   setEmailId(data.id);setDelivery("accepted");setNotice("Resend accepted your email. Check delivery status below.");
   setTo("");setSubject("");setMessage("");
  }catch(err){setNotice(err instanceof Error?err.message:"Could not confirm sending.");}
  finally{sending.current=false;setBusy(false);}
 }
 async function refreshDelivery(){
  if(!emailId||busy)return;setBusy(true);
  try{const res=await api(endpoint+"?id="+encodeURIComponent(emailId)),data=await res.json();if(!res.ok)throw Error(data.error||"Status unavailable.");setDelivery(data.status);}
  catch(err){setNotice(err instanceof Error?err.message:"Status unavailable.");}
  finally{setBusy(false);}
 }
 const fieldStyle={width:"100%",boxSizing:"border-box" as const,padding:12,borderRadius:10,border:"1px solid var(--border)",background:"var(--surface)",color:"var(--text)"};
 return <main className="trainer-shell" style={{maxWidth:800,margin:"0 auto"}}>
  <header className="trainer-hero"><div><span className="trainer-eyebrow">PRIVATE · FOUNDER TOOLS</span><h1>Support email</h1><p>Send individual customer replies from Gym Log, without exposing your personal email address.</p></div><Link href="/" className="trainer-outline-button">Back to Gym Log</Link></header>
  <section className="trainer-next">
   {access==="checking"&&<p role="status">Checking founder access…</p>}
   {access==="signedout"&&<><p>Sign in with your founder account.</p><Link className="trainer-action" href="/?auth=signin&returnTo=%2Fsupport-admin">Sign in</Link></>}
   {access==="denied"&&<p role="alert">This page is only available to the Gym Log founder.</p>}
   {access==="error"&&<p role="alert">{notice}</p>}
   {access==="ready"&&<>
    <p><strong>From:</strong> {sender}<br/><strong>Reply-to:</strong> {replyTo}</p>
    <form onSubmit={send} style={{display:"grid",gap:14}}>
     <label>Recipient email<input style={fieldStyle} type="email" autoComplete="off" required maxLength={254} value={to} onChange={e=>setTo(e.target.value)} disabled={busy}/></label>
     <label>Subject<input style={fieldStyle} required maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)} disabled={busy}/></label>
     <label>Message<textarea style={fieldStyle} rows={12} required maxLength={10000} value={message} onChange={e=>setMessage(e.target.value)} disabled={busy}/></label>
     <div className="coach-builder-actions"><button type="button" className="trainer-outline-button" disabled={busy} onClick={()=>{setSubject("Re: Cannot register issue");setMessage("Hi there,\n\nThank you for reaching out and for your interest in Gym Log.\n\nWe have identified an issue with our registration email system that is preventing some new users from creating accounts. We are addressing this as a priority.\n\nWe apologize for the inconvenience and appreciate you bringing this to our attention.\n\nBest regards,\nGym Log Support");}}>Load registration support reply</button><button className="trainer-action" disabled={busy||!to.trim()||!subject.trim()||!message.trim()}>{busy?"Working…":"Send email"}</button></div>
    </form>
    {notice&&<p role="status" style={{overflowWrap:"anywhere"}}>{notice}</p>}
    {emailId&&<div className="trainer-next"><h3>Last email</h3><p>Provider status: <strong>{delivery}</strong></p><small style={{overflowWrap:"anywhere"}}>Resend ID: {emailId}</small><div><button type="button" className="trainer-outline-button" disabled={busy} onClick={refreshDelivery}>Check delivery status</button></div><p className="trainer-hint">Accepted means the provider accepted the request, not that the recipient has received it. Delivery status may change.</p></div>}
   </>}
  </section>
 </main>;
}
