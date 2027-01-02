"use client";
import {GymIcon} from "../components/GymIcon";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ProgramMetadata } from "./programMetadata";

const GOALS = [["muscle", "Build muscle"], ["strength", "Get stronger"], ["fat-loss", "Lose fat"], ["fitness", "Improve fitness"], ["conditioning", "Strength + conditioning"], ["powerlifting", "Powerlifting"], ["pilates", "Pilates"], ["yoga", "Yoga"]] as const;
const LEVELS = [["beginner", "Complete beginner"], ["intermediate", "Intermediate"], ["advanced", "Advanced"]] as const;
const DAYS = [2, 3, 4, 5, 6] as const;
const EQUIPMENT = [["gym", "Full gym"], ["home", "Home gym"], ["dumbbells", "Dumbbells"], ["machines", "Machines"], ["bodyweight", "Bodyweight"], ["reformer", "Reformer studio"]] as const;
const STYLES = [["full-body", "Full body"], ["upper-lower", "Upper / lower"], ["ppl", "Push / pull / legs"], ["powerlifting", "Powerlifting"], ["bodybuilding", "Bodybuilding"], ["pilates", "Pilates"], ["yoga", "Yoga"]] as const;
type Goal = typeof GOALS[number][0];

const equipmentReasons: Record<string, string> = {
  bodyweight: "your bodyweight preference",
  dumbbells: "your dumbbells",
  gym: "your full gym setup",
  home: "your home gym setup",
  machines: "your machine setup",
  reformer: "your supervised reformer setup",
};

function scoreProgram(p: ProgramMetadata, goal: Goal, level: string, days: number, equipment: string, style: string) {
  let score = 0; const reasons: string[] = [];
  if (p.days === days) { score += 18; reasons.push(`your ${days}-day schedule`); } else if (Math.abs(p.days - days) === 1) score += 9;
  if (!equipment) score += 6;
  else if (p.equipmentTags.includes(equipment)) { score += 16; reasons.push(equipmentReasons[equipment]); }
  else if (equipment === "home" && p.equipmentTags.includes("dumbbells")) score += 5;
  if (p.goalTags.includes(goal)) { score += 30; reasons.push(({muscle: "your muscle-building goal", strength: "your strength goal", "fat-loss": "your fat-loss goal", powerlifting: "your powerlifting goal", conditioning: "your strength and conditioning goal", fitness: "your fitness goal", pilates: "your Pilates goal", yoga: "your yoga goal"})[goal]); }
  if (!level) score += p.level === "All Levels" ? 8 : 4;
  else if (p.levelTag === level) { score += 20; reasons.push(`your ${p.level.toLowerCase()} experience level`); }
  else if (p.level === "All Levels") score += 12;
  else if ((level === "intermediate" && p.level === "Beginner") || (level === "advanced" && p.level === "Intermediate")) score += 5;
  if (style && p.styleTags.includes(style)) { score += 10; reasons.push(`your preferred ${STYLES.find(([value]) => value === style)?.[1].toLowerCase()} style`); }
  return { score, reasons };
}

export default function WorkoutFinder({ programs }: { programs: ProgramMetadata[] }) {
  const [goal, setGoal] = useState<Goal>("muscle"); const [level, setLevel] = useState(""); const [days, setDays] = useState(3); const [equipment, setEquipment] = useState(""); const [style, setStyle] = useState(""); const [submitted, setSubmitted] = useState(false);
  const recommendations = useMemo(() => programs.filter(p => (!["pilates","yoga"].includes(goal) || p.goalTags.includes(goal)) && (!p.equipmentTags.includes("reformer") || equipment === "reformer") && (equipment !== "reformer" || p.equipmentTags.includes("reformer"))).map(program => ({ program, ...scoreProgram(program, goal, level, days, equipment, style) })).sort((a,b) => b.score - a.score || a.program.name.localeCompare(b.program.name)).slice(0, 6), [programs, goal, level, days, equipment, style]);
  function showResults() { setSubmitted(true); window.setTimeout(() => document.getElementById("finder-results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }
  return <div className="finder-wrap">
    <div className="finder-card">
      <div className="finder-progress"><span>5 quick questions</span></div><h2>Find your workout program</h2><p className="finder-intro">We'll compare your answers against the Gym Log program library and show you the strongest matches.</p>
      <div className="finder-question"><label>What's your primary goal?</label><div className="finder-options">{GOALS.map(([value,label])=><button type="button" aria-pressed={goal===value} className={goal===value?"selected":""} onClick={()=>setGoal(value)} key={value}>{label}</button>)}</div></div>
      <div className="finder-question"><label>What's your experience?</label><div className="finder-options">{LEVELS.map(([value,label])=><button type="button" aria-pressed={level===value} className={level===value?"selected":""} onClick={()=>setLevel(value)} key={value}>{label}</button>)}</div></div>
      <div className="finder-question"><label>How many days can you train?</label><div className="finder-options compact">{DAYS.map(value=><button type="button" aria-pressed={days===value} className={days===value?"selected":""} onClick={()=>setDays(value)} key={value}>{value} days</button>)}</div></div>
      <div className="finder-question"><label>Where do you train?</label><div className="finder-options">{EQUIPMENT.map(([value,label])=><button type="button" aria-pressed={equipment===value} className={equipment===value?"selected":""} onClick={()=>setEquipment(value)} key={value}>{label}</button>)}</div></div>
      <div className="finder-question"><label>Do you have a preferred style? <small>Optional</small></label><div className="finder-options">{STYLES.map(([value,label])=><button type="button" aria-pressed={style===value} className={style===value?"selected":""} onClick={()=>setStyle(style===value?"":value)} key={value}>{label}</button>)}</div></div>
      <button type="button" className="finder-submit" onClick={showResults}>Find my programs <GymIcon name="forward"/></button>
    </div>
    {submitted && <section id="finder-results" className="finder-results"><div className="program-detail-kicker">YOUR TOP MATCHES</div><h2>Programs we'd start with</h2><p>These matches are ranked from your goals, experience, schedule, equipment and preferred training style.</p><div className="finder-results-grid">{recommendations.map((item,index)=><Link href={`/workout-programs/${item.program.slug}`} className="finder-result" key={item.program.slug}><div className="finder-result-top"><span className="finder-rank">#{index+1}</span>{index===0 && <span className="finder-match">Top recommendation</span>}</div><h3>{item.program.name}</h3><div className="finder-meta"><span>{item.program.category}</span><span>{item.program.days} days/week</span><span>{item.program.level}</span></div><p>{item.reasons.length ? `Matches ${item.reasons.slice(0, 2).join(" and ")}.` : "Closest available option. Review the schedule and equipment before starting."}</p><span className="finder-result-action">View program <strong><GymIcon name="forward"/></strong></span></Link>)}</div></section>}
    <style jsx>{`.finder-wrap{max-width:1160px;margin:0 auto;padding:20px}.finder-card{max-width:860px;margin-inline:auto;padding:28px;border:1px solid rgba(255,255,255,.1);border-radius:22px;background:rgba(255,255,255,.045);box-shadow:0 12px 36px rgba(0,0,0,.15)}.finder-progress{display:flex;justify-content:space-between;gap:12px;font-size:11px;letter-spacing:.08em;font-weight:800;opacity:.55}.finder-card h2{font-size:32px;letter-spacing:-.03em;margin:18px 0 8px}.finder-intro{line-height:1.6;opacity:.7;margin:0 0 28px}.finder-question{padding:22px 0;border-top:1px solid rgba(255,255,255,.08)}.finder-question label{display:block;font-weight:850;margin-bottom:12px}.finder-question small{font-weight:500;opacity:.5}.finder-options{display:flex;flex-wrap:wrap;gap:9px}.finder-options button{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:inherit;border-radius:11px;padding:11px 13px;font:inherit;font-size:13px;cursor:pointer}.finder-options button:hover,.finder-options button.selected{background:var(--accent,#ff5722);border-color:var(--accent,#ff5722);color:#111827;font-weight:800}.finder-submit{width:100%;border:0;border-radius:13px;padding:15px;background:var(--accent,#ff5722);color:#111827;font:inherit;font-weight:900;cursor:pointer;margin-top:10px}.finder-results{padding:55px 0 20px;scroll-margin-top:18px}.finder-results h2{font-size:32px;margin:7px 0}.finder-results>p{opacity:.65;line-height:1.6}.finder-results-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:22px}:global(a.finder-result){display:flex;flex-direction:column;min-width:0;min-height:215px;padding:20px;border:1px solid rgba(255,255,255,.1);border-radius:18px;background:rgba(255,255,255,.045);color:var(--text,#fafafa)!important;text-decoration:none!important;box-shadow:0 8px 28px rgba(0,0,0,.12);transition:transform .15s ease,background .15s ease,border-color .15s ease}:global(a.finder-result:visited){color:var(--text,#fafafa)!important;text-decoration:none!important}:global(a.finder-result:hover){transform:translateY(-3px);background:rgba(255,255,255,.07);border-color:var(--accent,#ff5722)}:global(a.finder-result:focus-visible){outline:2px solid var(--accent,#ff5722);outline-offset:3px}.finder-result-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.finder-rank{font-size:12px;font-weight:900;opacity:.58;color:var(--muted,#b0b3c0)!important}.finder-match{padding:6px 9px;border-radius:9px;background:var(--accent,#ff5722);color:#111827!important;font-size:11px;font-weight:900;white-space:nowrap}.finder-best{align-self:flex-start;margin-top:12px;padding:4px 7px;border-radius:6px;background:rgba(255,255,255,.08);font-size:9px;letter-spacing:.1em;font-weight:900;color:var(--accent,#ff5722)!important}:global(a.finder-result) h3{font-size:20px;line-height:1.15;margin:12px 0 9px;letter-spacing:-.02em;color:var(--text,#fafafa)!important;text-decoration:none!important}.finder-meta{display:flex;flex-wrap:wrap;gap:6px}.finder-meta span,.finder-reasons span{font-size:10px;line-height:1;padding:6px 7px;border-radius:7px;background:rgba(255,255,255,.055);opacity:.72;color:var(--text,#fafafa)!important}:global(a.finder-result) p{font-size:13px;line-height:1.5;opacity:.68;flex:1;margin:13px 0;color:var(--text,#fafafa)!important;text-decoration:none!important}.finder-reasons{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:15px}.finder-reasons span{color:var(--accent,#ff5722)!important;opacity:.9}.finder-result-action{margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:13px;border-top:1px solid rgba(255,255,255,.09);font-size:13px;font-weight:850;color:var(--accent,#ff5722)!important;text-decoration:none!important}.finder-result-action strong{font-size:16px;color:var(--accent,#ff5722)!important}@media(max-width:760px){.finder-results-grid{grid-template-columns:1fr}.finder-card{padding:21px}.finder-card h2,.finder-results h2{font-size:28px}}`}</style>
  </div>;
}
