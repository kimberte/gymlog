'use client';
import {useEffect,useRef,useState} from 'react';
import {challengeFetch} from '../lib/challenge/client';
import {historySummary,type HistoryPage,type HistoryRow} from '../lib/challenge/history';

const prettyDate=(day:string)=>new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
export default function ChallengeHistory({demoRows}:{demoRows?:HistoryRow[]}){
 const [rows,setRows]=useState<HistoryRow[]>(demoRows??[]),[before,setBefore]=useState<string|null>(null),[loading,setLoading]=useState(!demoRows),[error,setError]=useState('');
 const mounted=useRef(false);
 async function load(cursor:string|null){
  setLoading(true);setError('');
  try{const page=await challengeFetch<HistoryPage>('/api/challenge?history=1'+(cursor?'&before='+encodeURIComponent(cursor):''));
   if(mounted.current){setRows(old=>cursor?[...old,...page.rows.filter(row=>!old.some(r=>r.day===row.day))]:page.rows);setBefore(page.nextBefore);}
  }catch(e){if(mounted.current)setError((e as Error).message);}
  finally{if(mounted.current)setLoading(false);}
 }
 useEffect(()=>{mounted.current=true;if(!demoRows)void load(null);return()=>{mounted.current=false;};},[demoRows]); // demo is mounted only while this tab is visible
 return <section className="glc-panel glc-history">
  <h2>Challenge history</h2><p>Your private record of previous daily challenges. Activities, substitutions and partial completions stay here, separate from your workout log.</p>
  {demoRows&&<small className="glc-history-demo">Sample history for this interactive demo.</small>}
  {error&&<div className="glc-error" role="alert">{error} <button disabled={loading} onClick={()=>void load(rows.length?before:null)}>Retry</button></div>}
  {!rows.length&&!loading&&!error&&<div className="glc-history-empty"><strong>No past challenges yet.</strong><p>Once today ends, your opened challenge will appear here. Unopened days are not listed.</p></div>}
  <div className="glc-history-list">{rows.map((row,index)=>{const summary=historySummary(row);return <details key={row.day} className="glc-history-day" open={index===0?true:undefined}>
   <summary><div><small>{prettyDate(row.day)}</small><strong>{row.title}</strong></div><div className="glc-history-score"><span className={summary.completed===5?'glc-history-win':''}>{summary.completed}/5 complete</span><small>+{summary.xp} XP</small></div></summary>
   <ul>{summary.activities.map(({activity,original,done,swapped},i)=><li key={i}><span aria-label={done?'Completed':'Not completed'} className={'glc-history-status'+(done?' done':'')}>{done?'✓':'–'}</span><div><strong>{activity.name}</strong><small>{activity.target}</small>{swapped&&<small className="glc-history-swap">Replaced {original.name} · {original.target}</small>}</div><span className="glc-history-done">{done?'Done':'Not done'}</span></li>)}</ul>
  </details>;})}</div>
  {loading&&<p role="status">Loading history…</p>}
  {before&&!error&&<button className="glc-history-more" disabled={loading} onClick={()=>void load(before)}>Load older days</button>}
 </section>;
}
