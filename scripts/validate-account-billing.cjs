const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const exportsObj={};const source=fs.readFileSync("app/lib/accountBillingClosure.ts","utf8");
vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exportsObj,require:(name)=>name==="server-only"?{}:require(name),console,Date,Set,Promise});
const {stopAccountBilling,stopDependentTrainerAi,stopLateClosedSubscription}=exportsObj;
const user={id:"12345678-1234-4123-8123-123456789012",email:"owner@example.com",email_confirmed_at:"2026-01-01"};
const now=Math.floor(Date.now()/1000),end=now+86400*10,aiEnd=now+86400*20;
const mk=(id,product,customer,metadata,period)=>({id,livemode:true,status:"active",customer,metadata,cancel_at:null,cancel_at_period_end:false,items:{data:[{price:{product},current_period_end:period}]}});
function fixture(){
 const legacy=mk("sub_p","prod_U2VK87KRolmqVe","cus_p",{},end);
 const trainer=mk("sub_t","prod_VflJTOBo5fRQHs","cus_t",{app:"gym_log_trainers",trainer_id:user.id},end);
 const ai=mk("sub_a","prod_Vm97YJ6XmENjJK","cus_a",{app:"gym_log_ai_live",user_id:user.id,mode:"trainer"},aiEnd);
 const other=mk("sub_other","prod_VflJTOBo5fRQHs","cus_other",{app:"gym_log_trainers",trainer_id:"other"},end);
 const subs=[legacy,trainer,ai,other],changes=[],sessions=[{id:"cs_p",livemode:true,status:"complete",mode:"subscription",customer:"cus_p",subscription:"sub_p",client_reference_id:user.id,customer_details:{email:user.email}},{id:"cs_open",livemode:true,status:"open",mode:"subscription",customer:"cus_a",client_reference_id:user.id,metadata:{app:"gym_log_ai_live",user_id:user.id,mode:"trainer"}}];
 let closing=false,busy=false;
 const db={from(table){const filters={};const chain={upsert:async()=>({error:null}),select(){return chain},eq(k,v){filters[k]=v;return chain},maybeSingle(){return Promise.resolve({data:table==="subscriptions"?{stripe_subscription_id:"sub_p",status:"active"}:table==="trainer_billing"?{stripe_customer_id:"cus_t",stripe_subscription_id:"sub_t",checkout_lease_until:busy?new Date(Date.now()+100000).toISOString():null}:table==="gl_ai_live_billing"?{customer_id:"cus_a"}:table==="gl_account_closures"&&closing?{user_id:user.id}:null,error:null})},then(resolve){resolve({data:table==="gl_ai_live_billing"?[{customer_id:"cus_a",mode:"trainer",lease_until:null}]:[],error:null})}};return chain}};
 const iterator=(data)=>({data,has_more:false,async *[Symbol.asyncIterator](){yield* data}});
 const stripe={subscriptions:{list:({customer}={})=>iterator(subs.filter(s=>!customer||s.customer===customer)),retrieve:async id=>subs.find(s=>s.id===id),cancel:async(id,opts)=>{assert.equal(opts.invoice_now,false);assert.equal(opts.prorate,false);const s=subs.find(s=>s.id===id);s.status="canceled";s.ended_at=now;changes.push(["cancel",id]);return s},update:async(id,opts)=>{const s=subs.find(s=>s.id===id);s.cancel_at=opts.cancel_at;changes.push(["schedule",id,opts.cancel_at]);return s}},checkout:{sessions:{list:({customer,subscription,status}={})=>iterator(sessions.filter(x=>(!customer||x.customer===customer)&&(!subscription||x.subscription===subscription)&&(!status||x.status===status))),listLineItems:async id=>({has_more:false,data:[{price:{product:id==="cs_p"?"prod_U2VK87KRolmqVe":"prod_Vm97YJ6XmENjJK"}}]}),expire:async id=>{sessions.find(s=>s.id===id).status="expired";changes.push(["expire",id])},retrieve:async id=>sessions.find(s=>s.id===id)}}};
 return {db,stripe,subs,sessions,changes,close:()=>{closing=true},busy:()=>{busy=true}};
}
(async()=>{
 let f=fixture();await stopAccountBilling(f.db,f.stripe,user,"trainer");assert.equal(f.subs[0].cancel_at,null);assert.equal(f.subs[1].cancel_at,end);assert.equal(f.subs[2].cancel_at,end);assert.equal(f.subs[3].cancel_at,null);assert.equal(f.sessions[1].status,"expired");
 await stopAccountBilling(f.db,f.stripe,user,"trainer");assert.equal(f.changes.filter(x=>x[0]==="schedule").length,2);
 f=fixture();await stopAccountBilling(f.db,f.stripe,user,"individual");assert.equal(f.subs[0].cancel_at,end);assert.equal(f.subs[1].cancel_at,null);assert.equal(f.subs[2].cancel_at,null);
 f=fixture();await stopAccountBilling(f.db,f.stripe,user,"trainer_ai");assert.equal(f.subs[1].cancel_at,null);assert.equal(f.subs[2].cancel_at,aiEnd);
 f=fixture();await stopAccountBilling(f.db,f.stripe,user,"all",true);assert.equal(f.subs.slice(0,3).every(s=>s.status==="canceled"),true);assert.equal(f.subs[3].status,"active");
 f=fixture();f.busy();await assert.rejects(stopAccountBilling(f.db,f.stripe,user,"all",true),/checkout is in progress/);assert.equal(f.changes.length,0);
 f=fixture();f.sessions[0].customer_details.email="wrong@example.com";await assert.rejects(stopAccountBilling(f.db,f.stripe,user,"all",true),/ownership needs review/);assert.equal(f.changes.length,0);
 f=fixture();await stopDependentTrainerAi(f.db,f.stripe,user.id,end);assert.equal(f.subs[2].cancel_at,end);assert.equal(f.subs[1].cancel_at,null);
 f=fixture();assert.equal(await stopLateClosedSubscription(f.db,f.stripe,user.id,"sub_t","cus_t"),false);f.close();assert.equal(await stopLateClosedSubscription(f.db,f.stripe,user.id,"sub_t","cus_t"),true);assert.equal(f.subs[1].status,"canceled");await assert.rejects(stopLateClosedSubscription(f.db,f.stripe,user.id,"sub_other","cus_other"),/metadata mismatch/);
 console.log("Account billing tests passed: scope isolation, trainer dependency, idempotent schedule, immediate cancellation, checkout expiry, lease block, ownership validation and late closure.");
})().catch(e=>{console.error(e);process.exit(1)});

// Bundled trainer plans use a single monthly membership with a server-enforced credit allowance.
const bundlePlanSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app/lib/trainerBundlePlans.ts"),"utf8");
require("node:assert/strict").match(bundlePlanSource,/amount:999,limit:20,credits:100/);
require("node:assert/strict").match(bundlePlanSource,/amount:2499,limit:50,credits:300/);
require("node:assert/strict").match(bundlePlanSource,/TRAINER_TRIAL_CREDITS=10/);
const bundleRouteSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app/api/ai-builder/live/route.ts"),"utf8");
require("node:assert/strict").match(bundleRouteSource,/gl_ai_reserve_trainer_bundle/);
const addOnSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app/api/ai-billing/live/route.ts"),"utf8");
require("node:assert/strict").match(addOnSource,/mode==="trainer"&&body.action==="checkout"/);
console.log("Trainer bundle pricing, trial allowance and retired checkout guard verified.");

const individualPlanSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app/lib/individualProPlan.ts"),"utf8");
assert.match(individualPlanSource,/amount:399,credits:50,trialCredits:INDIVIDUAL_TRIAL_CREDITS,trialDays:INDIVIDUAL_TRIAL_DAYS/);
const trialExports={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync("app/lib/individualTrial.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:trialExports,Date,Number});
assert.equal(trialExports.INDIVIDUAL_TRIAL_CREDITS,10);
assert.equal(trialExports.INDIVIDUAL_TRIAL_DAYS,30);
const t0=Date.parse("2026-12-15T12:00:00Z"), tiso=new Date(t0).toISOString();
assert.equal(trialExports.trialWindow(tiso,t0).active,true);
assert.equal(trialExports.trialWindow(tiso,t0+30*86400000-1).active,true);
assert.equal(trialExports.trialWindow(tiso,t0+30*86400000).active,false);
assert.equal(trialExports.trialWindow(tiso,t0-1),null);
assert.equal(trialExports.trialWindow(null,t0),null);
assert.equal(trialExports.trialWindow("invalid",t0),null);
const trialSql=fs.readFileSync("docs/individual-trial-rollout.review.sql","utf8");
assert.match(trialSql,/lim:=10;/);
assert.match(trialSql,/interval '720 hours'/);
assert.match(trialSql,/created_at>=trial_start/);
assert.match(trialSql,/ON CONFLICT\(singleton\) DO NOTHING/);
console.log("30-day trial duration, expiry boundary, invalid identity timestamp, credit limit and staged SQL invariants verified.");
const individualRouteSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app/api/ai-builder/live/route.ts"),"utf8");
require("node:assert/strict").match(individualRouteSource,/gl_ai_reserve_individual_trial/);require("node:assert/strict").match(individualRouteSource,/p_confirmed_at:s.user.email_confirmed_at/);
const subscribeSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app/subscribe/SubscribeClient.tsx"),"utf8");
require("node:assert/strict").doesNotMatch(subscribeSource,/NEXT_PUBLIC_STRIPE_PAYMENT_LINK|buy\.stripe\.com/);console.log("Unified Pro price, trial reservation and retired payment links verified.");
