const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),path=require('node:path');
const cache=new Map();function load(file){const key=path.resolve(file);if(cache.has(key))return cache.get(key);const m={exports:{}};cache.set(key,m.exports);const js=ts.transpileModule(fs.readFileSync(key,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;new Function('exports','module','require',js)(m.exports,m,s=>s.startsWith('.')?load(path.resolve(path.dirname(key),s+'.ts')):require(s));cache.set(key,m.exports);return m.exports;}
const {CATALOG,DEFAULT,LEVELS,EQUIPMENT,LIMITS,eligible,alternatives,tailor,estimateMinutes,validPreference,validFamilies}=load('app/lib/challenge/catalog.ts');
const {draftSchedule,isDraft,dateKey,editableFrom,validDay,validZone,addDays}=load('app/lib/challenge/schedule.ts');
const {BADGES,EMPTY_STATS}=load('app/lib/challenge/stats.ts');
assert(CATALOG.length*LEVELS.length>=100);assert.equal(new Set(CATALOG.map(f=>f.id)).size,CATALOG.length);
assert(validDay('2028-02-29'));assert(!validDay('2027-02-29'));assert(validZone('America/Toronto'));assert(!validZone('Invalid/Zone'));
assert.deepEqual(dateKey(new Date('2027-01-01T09:59:59Z'),'America/Toronto'),{day:'2027-01-01',hour:4});
assert.deepEqual(dateKey(new Date('2027-01-01T10:00:00Z'),'America/Toronto'),{day:'2027-01-01',hour:5});
assert.deepEqual(dateKey(new Date('2027-01-02T05:00:00Z'),'America/Toronto'),{day:'2027-01-02',hour:0});
assert.deepEqual(dateKey(new Date('2027-03-14T09:00:00Z'),'America/Toronto'),{day:'2027-03-14',hour:5});
assert.deepEqual(dateKey(new Date('2027-11-07T10:00:00Z'),'America/Toronto'),{day:'2027-11-07',hour:5});
assert.equal(editableFrom(new Date('2027-01-01T10:00:00Z')),'2027-01-03');
assert(!validFamilies(['squat','squat','plank','march','chest']));assert(!validPreference({...DEFAULT,excluded:CATALOG.map(f=>f.id)}));assert(!validPreference({...DEFAULT,equipment:['full_gym']}));
let scenarios=0;const rows=draftSchedule('2027-01-01',90,12345);assert.equal(rows.length,90);assert.equal(rows[89].day,addDays(rows[0].day,89));assert(rows.every(d=>d.status==='draft'&&isDraft(d)));assert.equal(new Set(rows.map(d=>d.families.slice().sort().join(','))).size,90);
for(const level of LEVELS)for(let mask=0;mask<2**EQUIPMENT.length;mask++)for(let flags=0;flags<2**LIMITS.length;flags++){
 const p={...DEFAULT,level,equipment:EQUIPMENT.filter((_,i)=>mask&(1<<i)),limits:LIMITS.filter((_,i)=>flags&(1<<i))};if(!validPreference(p))continue;
 for(const d of rows){const activities=tailor(d.families,p);assert.equal(activities.length,5,JSON.stringify({d,p}));assert.equal(new Set(activities.map(a=>a.family)).size,5);assert(activities.every(a=>eligible(a,p)));assert(estimateMinutes(activities)>=5&&estimateMinutes(activities)<=10);assert(alternatives(p,activities.map(x=>x.family)).every(a=>eligible(a,p)&&!activities.some(x=>x.family===a.family)));scenarios++;}
}
const restricted={...DEFAULT,level:'intermediate',limits:['floor','jumping'],excluded:['squat','burpee','pullup']};assert(validPreference(restricted));assert(tailor(['squat','burpee','pullup','pushup','plank'],restricted).every(a=>eligible(a,restricted)));
assert(BADGES.every(b=>!b.earned(EMPTY_STATS)));assert(BADGES[0].earned({...EMPTY_STATS,fullDays:1}));assert(BADGES[1].earned({...EMPTY_STATS,bestStreak:7}));
console.log(`Challenge validation passed: ${CATALOG.length} families, ${CATALOG.length*4}+ variants, 90 unique draft days, ${scenarios.toLocaleString()} level/equipment/limitation/day cases; time zone, DST, eligibility, replacement and badge checks.`);
