const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const js=ts.transpileModule(fs.readFileSync("app/lib/ownerPeriod.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const m={exports:{}};new Function("exports","module",js)(m.exports,m);
const {ownerRange,ownerRangeBounds,inOwnerRange,validDay,rangeFromUrl}=m.exports;
assert.deepEqual(ownerRange("today","2026-12-14"),{start:"2026-12-14",end:"2026-12-14"});
assert.deepEqual(ownerRange("week","2026-12-14"),{start:"2026-12-14",end:"2026-12-14"});
assert.deepEqual(ownerRange("week","2026-12-20"),{start:"2026-12-14",end:"2026-12-20"});
assert.deepEqual(ownerRange("last7","2026-12-14"),{start:"2026-12-08",end:"2026-12-14"});
assert.deepEqual(ownerRange("month","2026-12-14"),{start:"2026-12-01",end:"2026-12-14"});
assert.deepEqual(ownerRange("yesterday","2027-01-01"),{start:"2026-12-31",end:"2026-12-31"});
assert.deepEqual(ownerRange("custom","2026-12-14","2026-12-01","2026-12-03"),{start:"2026-12-01",end:"2026-12-03"});
assert.equal(validDay("2026-02-30"),false);
assert.equal(rangeFromUrl(new URL("https://example.test?from=2026-12-15&to=2026-12-15"),"2026-12-14"),null);
const day=ownerRange("today","2026-12-14");
assert.equal(inOwnerRange("2026-12-14T04:59:59Z",day),false);assert.equal(inOwnerRange("2026-12-14T05:00:00Z",day),true);
assert.equal(inOwnerRange("2026-12-15T04:59:59Z",day),true);assert.equal(inOwnerRange("2026-12-15T05:00:00Z",day),false);
assert.deepEqual(ownerRangeBounds({start:"2026-03-08",end:"2026-03-08"}),{from:"2026-03-08T05:00:00.000Z",until:"2026-03-09T04:00:00.000Z"});
assert.deepEqual(ownerRangeBounds({start:"2026-11-01",end:"2026-11-01"}),{from:"2026-11-01T04:00:00.000Z",until:"2026-11-02T05:00:00.000Z"});
console.log("Owner reporting period tests passed: presets, Toronto date boundaries, DST, invalid ranges.");
// Account activity can include an older account verified today, but never an
// unrelated unverified account. Current follow-up queues are a separate view.
const {ownerAccountActivity,ownerClosureActivity,ownerRangeQuery,sameOwnerRange}=m.exports;
assert.equal(ownerAccountActivity({created:"2026-12-01T12:00:00Z",emailConfirmedAt:"2026-12-14T12:00:00Z"},day),true);
assert.equal(ownerAccountActivity({created:"2026-12-01T12:00:00Z",emailConfirmedAt:null,lastSignIn:null},day),false);
assert.equal(ownerClosureActivity({requestedAt:"2026-12-01T12:00:00Z",deletedAt:"2026-12-14T12:00:00Z",billingStoppedAt:null},day),true);
assert.equal(ownerClosureActivity({requestedAt:"2026-12-01T12:00:00Z",deletedAt:null,billingStoppedAt:null},day),false);
assert.equal(ownerRangeQuery(day),"from=2026-12-14&to=2026-12-14");
assert.equal(sameOwnerRange(day,{start:"2026-12-14",end:"2026-12-15"}),false);

// Exercise the actual owner read endpoint with an in-memory Supabase adapter.
// The mock applies range predicates before page limits, including >500 rows.
function loadModule(path,imports){
  const output=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const module={exports:{}};new Function("require","exports","module",output)(name=>{if(name in imports)return imports[name];throw Error("Unexpected module "+name)},module.exports,module);return module.exports;
}
const now=new Date(),today=m.exports.torontoDate(now),yesterday=m.exports.shiftDate(today,-1),old=m.exports.shiftDate(today,-4);
const midnight=d=>m.exports.ownerRangeBounds({start:d,end:d}).from;
const stamp=(d,seconds=1)=>new Date(Date.parse(midnight(d))+seconds*1000).toISOString();
const signup=(id,created,verified=null)=>({id,email:id+"@example.invalid",created_at:created,email_confirmed_at:verified,last_sign_in_at:null,confirmation_sent_at:null});
const users=[signup("today",stamp(today),stamp(today)),signup("late-verification",stamp(old),stamp(today)),signup("yesterday",stamp(yesterday),stamp(yesterday)),signup("old-unverified",stamp(old)),signup("owner",stamp(old),stamp(old)),signup("test-user",stamp(today),stamp(today))];
const request=(id,d)=>({id,mode:"individual",user_id:"today",created_at:stamp(d),credits:1,reserved_cents:1,estimated_microusd:1000,status:"succeeded"});
const rows={
  gl_ai_budget:[{id:true,funded_cents:500,reserved_cents:10,enabled:true}],
  gl_ai_owner_settings:[{id:true,monthly_cap_cents:10000}],
  gl_ai_access:[{user_id:"owner",admin:true}],
  gl_ai_requests:[request("today",today),...Array.from({length:510},(_,i)=>request("older-"+i,yesterday))],
  gl_ai_credit_adjustments:[{id:1,mode:"individual",user_id:"owner",created_at:stamp(yesterday),credits:2,reason:"test"}],
  trainer_profiles:[{user_id:"yesterday",created_at:stamp(yesterday),trial_started_at:stamp(yesterday),trial_terms_accepted_at:stamp(yesterday),subscription_status:"trialing",trial_ends_at:"2099-01-01T00:00:00Z"}],
  trainer_billing:[],subscriptions:[],trainer_clients:[],profiles:[],
  gl_ai_denials:[{user_id:"today",day:today,reason:"limit",count:1},{user_id:"yesterday",day:yesterday,reason:"limit",count:2}],
  gl_ai_admin_events:[{id:1,created_at:stamp(yesterday),action:"grant"}],
  gl_ai_owner_analytics_snapshot:[],
  gl_support_tickets:[
   {id:"today",status:"resolved",created_at:stamp(today)},
   {id:"yesterday",status:"resolved",created_at:stamp(yesterday)},
   {id:"old-open",status:"open",created_at:stamp(old)}
  ],
  gym_log_owner_alerts:[{id:"today-legacy",kind:"feedback",body:"Legacy request",created_at:stamp(today)},{id:"old-legacy",kind:"feedback",body:"Legacy request",created_at:stamp(old)}],
  gl_account_closures:[
   {user_id:"old-pending",requested_at:stamp(old),deleted_at:null,billing_stopped_at:null},
   {user_id:"completed-today",requested_at:stamp(old),deleted_at:stamp(today),billing_stopped_at:stamp(today)},
   {user_id:"completed-yesterday",requested_at:stamp(yesterday),deleted_at:stamp(yesterday),billing_stopped_at:stamp(yesterday)}
  ],
  gl_account_closure_subscriptions:[],
  gl_ai_owner_test_history:[{request_id:"today-test",owner_id:"owner",created_at:stamp(today)},{request_id:"old-test",owner_id:"owner",created_at:stamp(old)}],
  gl_ai_benchmark_runs:[{id:"today-run",created_at:stamp(today),result:{scenarios:[]}},{id:"yesterday-run",created_at:stamp(yesterday),result:{scenarios:[]}}],
  gl_ai_owner_ad_daily:[{range_start:today,platform:"Google Ads",campaign_id:"1",spend:1},{range_start:yesterday,platform:"Google Ads",campaign_id:"1",spend:3}]
};
let pages=[];
class Query{
  constructor(table){this.table=table;this.rows=(rows[table]||[]).slice();this.opts={};this.offset=0;this.end=Infinity;this.isSingle=false;}
  select(_fields,opts={}){this.opts=opts;return this}
  eq(k,v){this.rows=this.rows.filter(r=>r[k]===v);return this}
  in(k,v){this.rows=this.rows.filter(r=>v.includes(r[k]));return this}
  is(k,v){this.rows=this.rows.filter(r=>r[k]===v);return this}
  not(k,operator,v){this.rows=this.rows.filter(r=>operator==="is"?r[k]!==v:operator==="like"?!String(r[k]||"").startsWith(v.slice(0,-1)):true);return this}
  or(expr){const tests=Array.from(expr.matchAll(/and\((\w+)\.gte\.([^,]+),\1\.lt\.([^\)]+)\)/g));this.rows=this.rows.filter(r=>tests.some(([,k,from,until])=>r[k]!=null&&r[k]>=from&&r[k]<until));return this}
  gte(k,v){this.rows=this.rows.filter(r=>r[k]>=v);return this}
  lte(k,v){this.rows=this.rows.filter(r=>r[k]<=v);return this}
  lt(k,v){this.rows=this.rows.filter(r=>r[k]<v);return this}
  order(){return this}
  range(a,b){this.offset=a;this.end=b+1;pages.push({table:this.table,a,b});return this}
  limit(n){this.end=n;return this}
  single(){this.isSingle=true;return this}
  maybeSingle(){return this.single()}
  then(resolve){const selected=this.rows.slice(this.offset,this.end);return Promise.resolve({data:this.opts.head?null:this.isSingle?selected[0]||null:selected,count:this.opts.count==="exact"?this.rows.length:null,error:null}).then(resolve)}
}
let authorized=true, trialReportingAvailable=true;
const session={access:{admin:true},environment:"production",user:{id:"owner"},db:{from:table=>new Query(table),auth:{admin:{listUsers:async()=>({data:{users},error:null})}},rpc:async(name,args)=>{
 if(name==="gl_individual_trial_owner_counts"){
  assert.ok(args.p_excluded.includes("owner"));
  if(!trialReportingAvailable)return {data:null,error:{code:"PGRST202"}};
  const hasToday=stamp(today)>=args.p_from&&stamp(today)<args.p_until;
  const hasYesterday=stamp(yesterday)>=args.p_from&&stamp(yesterday)<args.p_until;
  return {data:{started:hasToday?1:0,expired:hasYesterday?1:0,open:2},error:null};
 }
 assert.equal(name,"gl_activation_counts");
 return {data:[{stage:"ai_opened",accounts:args.p_users.length}],error:null};
}}};
const api=loadModule("app/api/owner/route.ts",{"next/server":{NextResponse:{json:(data,options)=>({data,status:options.status})}},"@supabase/supabase-js":{},"../../lib/ownerSession":{ownerSession:async()=>authorized?session:null},"../../lib/programs":{PROGRAMS:[]},"../../lib/exerciseRegistry":{MASTER_EXERCISES:[]},"../../lib/ownerPeriod":m.exports});
async function report(date){const r=await api.GET(new Request("https://example.test/api/owner?"+ownerRangeQuery({start:date,end:date})));assert.equal(r.status,200,JSON.stringify(r.data));return r.data}
(async()=>{
  const t=await report(today),y=await report(yesterday);
  assert.equal(t.range.start,today);assert.equal(y.range.start,yesterday);
  assert.deepEqual(t.accountDaily,[{date:today,registered:1,confirmed:2,latestSignIn:0}]);
  assert.deepEqual(y.accountDaily,[{date:yesterday,registered:1,confirmed:1,latestSignIn:0}]);
  assert.equal(t.acquisitionDaily[0].verified,1); // cohort, not daily verification events
  assert.deepEqual(t.accounts.map(a=>a.id).sort(),["late-verification","today"]);
  assert.deepEqual(y.accounts.map(a=>a.id),["yesterday"]);
  assert.deepEqual(t.followupAccounts.map(a=>a.id),["old-unverified"]);
  assert.deepEqual(y.followupAccounts.map(a=>a.id),["old-unverified"]);
  assert.equal(t.requests.length,1);assert.equal(y.requests.length,510);
  assert.equal(y.aiDaily[0].attempts,510);
  assert.equal(t.adDaily[0].spend,1);assert.equal(y.adDaily[0].spend,3);
  assert.equal(t.periodBilling.trainerTrials,0);assert.equal(y.periodBilling.trainerTrials,1);
  assert.deepEqual(t.noCardTrial,{started:1,expired:0,open:2});
  assert.deepEqual(y.noCardTrial,{started:0,expired:1,open:2});
  trialReportingAvailable=false;assert.equal((await report(today)).noCardTrial,null);trialReportingAvailable=true;
  assert.equal(t.denials[0].count,1);assert.equal(y.denials[0].count,2);
  assert.equal(t.events.length,0);assert.equal(y.events.length,1);
  assert.equal(t.adjustments.length,0);assert.equal(y.adjustments.length,1);
  assert.equal(t.monthReserved,y.monthReserved); // safety limits never change with historical dates
  assert.deepEqual(t.usage,y.usage);
  assert.ok(pages.some(p=>p.table==="gl_ai_requests"&&p.a===500),"must paginate after period filtering");
  assert.equal((await api.GET(new Request("https://example.test?from="+today+"&to="+yesterday))).status,400);
  // Support's default list is strictly received-in-range; unresolved queue is explicit.
  const support=loadModule("app/api/owner/support/route.ts",{"../../../lib/ownerSession":{ownerSession:async()=>session},"../../../lib/ownerPeriod":m.exports,"../../../lib/supportDraft":{},"../../../lib/personalProgramValidation":{}});
  const currentQuery=ownerRangeQuery({start:today,end:today});
  const supportPeriod=await (await support.GET(new Request("https://example.test?"+currentQuery))).json();
  assert.deepEqual(supportPeriod.tickets.map(t=>t.id),["today"]);assert.equal(supportPeriod.total,1);assert.deepEqual(supportPeriod.legacy.map(t=>t.id),["today-legacy"]);
  const supportQueue=await (await support.GET(new Request("https://example.test?"+currentQuery+"&scope=queue"))).json();
  assert.deepEqual(supportQueue.tickets.map(t=>t.id),["old-open"]);assert.equal(supportQueue.legacy.length,0);
  const supportOpen=await (await support.GET(new Request("https://example.test?"+currentQuery+"&status=open"))).json();
  assert.equal(supportOpen.total,0);
  // Closure counts are based on the event timestamp, not the original request.
  const closures=loadModule("app/api/owner/closures/route.ts",{"next/server":{NextResponse:{json:(data,options)=>({data,status:options.status})}},"../../../lib/ownerPeriod":m.exports,"../../../lib/ownerSession":{ownerSession:async()=>session},"../../../lib/accountBillingClosure":{closureStripe:()=>({subscriptions:{list:async function*(){}}})},"../../../lib/closureOwnerEmail":{}});
  const closurePeriod=await closures.GET(new Request("https://example.test?"+currentQuery));
  assert.equal(closurePeriod.status,200);assert.deepEqual(closurePeriod.data.period,{requested:0,deleted:1,billingStopped:1});assert.deepEqual(closurePeriod.data.records.map(r=>r.id),["completed-today"]);
  const closureQueue=await closures.GET(new Request("https://example.test?"+currentQuery+"&scope=audit"));
  assert.equal(closureQueue.data.records.length,3);assert.equal(closureQueue.data.pending,1);assert.deepEqual(closureQueue.data.period,closurePeriod.data.period);
  // AI history filters before the row limit, including benchmark batches.
  const history=loadModule("app/api/owner/ai-test-history/route.ts",{"next/server":{NextResponse:{json:(data,options)=>({data,status:options.status})}},"../../../lib/ownerPeriod":m.exports,"../../../lib/aiLiveBilling":{liveAiSession:async()=>session,ownerBillingPilot:async()=>true}});
  const aiHistory=await history.GET(new Request("https://example.test?"+currentQuery));
  assert.equal(aiHistory.status,200);assert.deepEqual(aiHistory.data.tests.map(t=>t.request_id),["today-test"]);assert.deepEqual(aiHistory.data.runs.map(t=>t.id),["today-run"]);
  authorized=false;assert.equal((await api.GET(new Request("https://example.test"))).status,403);
  console.log("Owner endpoint fixture tests passed: period isolation, late verification, cohorts, follow-up queue, billing trials, advertising, AI pagination, budget invariance, support queues, closure event dates, AI history and access control.");
})().catch(err=>{console.error(err);process.exitCode=1});
