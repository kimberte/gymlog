"use client";

import Link from "next/link";
import ChallengeHomeCard from "../components/ChallengeHomeCard";
import { useEffect, useMemo, useState } from "react";
import { getDayEntries, loadWorkouts } from "../lib/storage";
import {formatWorkoutTime} from "../lib/workoutSchedule";
import {extractPersonalData,periodSummary,localDateKey,shiftDay} from "../lib/personalProgress";
import { FEATURED_PROGRAM, getProgram, PROGRAMS } from "../lib/programs";
import { ALL_BLOG_POSTS } from "../blog/blogPosts";
import "./welcome-homepage.css";

const programCount=new Set(PROGRAMS.map(p=>p.slug)).size;
const WELCOME_SEEN_DATE_KEY = "gym-log-welcome-seen-date";

function dateKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function formatToday(d = new Date()) { return new Intl.DateTimeFormat("en-CA", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(d); }

export default function WelcomePage() {
  const [workouts, setWorkouts] = useState<Record<string, any>>({});
  const featured = getProgram(FEATURED_PROGRAM.slug);
  const latestBlogs = ALL_BLOG_POSTS.slice(0, 3);

  useEffect(() => {
    setWorkouts(loadWorkouts());
    try {
      localStorage.setItem(WELCOME_SEEN_DATE_KEY, dateKey());
    } catch {}
  }, []);

  const today = useMemo(() => dateKey(), []);
  const progress=useMemo(()=>periodSummary(extractPersonalData(workouts as any,today),shiftDay(today,-29),today),[workouts,today]);
  const todayWorkouts = getDayEntries(workouts as any, today);
  const workoutNames = todayWorkouts.map(w=>[String(w.title||"").trim()||"Workout",formatWorkoutTime(w.scheduledTime)].filter(Boolean).join(" · "));
  const primaryWorkout = workoutNames[0] || "No workout logged yet";
  const workoutCount = todayWorkouts.length;

  return <main className="welcome-homepage">
    <div className="welcome-home-shell">
      <Link href="/" className="welcome-today-card">
        <div className="welcome-today-top"><span className="welcome-section-kicker">TODAY</span><span className="welcome-open-link">Open calendar →</span></div>
        <div className="welcome-today-date">{formatToday()}</div>
        <div className="welcome-today-workout">{primaryWorkout}</div>
        {workoutCount > 1 && <div className="welcome-today-extra">+ {workoutCount - 1} more workout{workoutCount - 1 === 1 ? "" : "s"}</div>}
        {!workoutCount && <div className="welcome-today-extra">Tap to log today's training</div>}
      </Link>

      <ChallengeHomeCard/>

      {featured && <Link href={`/workout-programs/${featured.slug}`} className="welcome-featured-card" style={{marginTop:14}}>
        <div className="welcome-featured-visual"><span>{FEATURED_PROGRAM.visualLines[0]}<br/>{FEATURED_PROGRAM.visualLines[1]}</span><div className="welcome-featured-mark">GL</div></div>
        <div className="welcome-featured-content"><span className="welcome-section-kicker">{FEATURED_PROGRAM.label}</span><h2>{featured.name}</h2><p>{featured.description}</p><div className="welcome-featured-meta"><span>{featured.goal}</span><span>{featured.days} days/week</span><span>{featured.level}</span></div><strong>View free program →</strong></div>
      </Link>}

      <Link href="/?settings=1" className="welcome-today-card" style={{marginTop:14}}><div className="welcome-today-top"><span className="welcome-section-kicker">YOUR FITNESS CALENDAR · FREE</span><span className="welcome-open-link">Set workout times →</span></div><div className="welcome-today-workout">Make time for your next workout.</div><div className="welcome-today-extra">Set typical training times, get push reminders and move planned personal workouts when life changes.</div></Link>

      <Link href="/trainers/client" className="welcome-today-card" style={{marginTop:14}}><div className="welcome-today-top"><span className="welcome-section-kicker">MY COACHING</span><span className="welcome-open-link">Open coaching →</span></div><div className="welcome-today-workout">Training with a coach?</div><div className="welcome-today-extra">Review assigned workouts, messages and progress.</div></Link>

      <Link href="/progress" className="welcome-today-card welcome-progress-card"><div className="welcome-today-top"><span className="welcome-section-kicker">MY PROGRESS · LAST 30 DAYS</span><span className="welcome-open-link">View progress →</span></div><div className="welcome-progress-metrics"><div><strong>{progress.sessions.length}</strong><small>Workouts completed</small></div><div><strong>{progress.sets.length}</strong><small>Structured sets logged</small></div><div><strong>{progress.days}</strong><small>Training days</small></div></div><p>Free strength charts, exercise history and personal records from your structured workouts.</p></Link>
      <Link href="/progress/media" className="welcome-today-card" style={{marginTop:14}}><div className="welcome-today-top"><span className="welcome-section-kicker">PRIVATE FITNESS JOURNAL · PRO</span><span className="welcome-open-link">Photos &amp; videos →</span></div><div className="welcome-today-workout">Document your progress.</div><div className="welcome-today-extra">Save up to 500 photos and 20 one-minute clips. Compare your progress privately.</div></Link>
      <Link href="/workout-programs" className="welcome-today-card welcome-program-library"><div className="welcome-today-top"><span className="welcome-section-kicker">WORKOUT PROGRAM LIBRARY</span><span className="welcome-open-link">Browse programs →</span></div><div className="welcome-library-count">{programCount} <span>free workout programs</span></div><h2>Choose a plan. Start training.</h2><p>Find a free routine for strength, muscle building, home workouts, running or conditioning that fits your goals, schedule and equipment. Pick a start date and import directly into your calendar in Structured or Notes format.</p><div className="welcome-featured-meta"><span>Strength</span><span>Muscle building</span><span>Glutes</span><span>Home workouts</span><span>Beginner</span></div><strong>Explore the program library →</strong></Link>

      {latestBlogs.length > 0 && <section aria-label="Latest from the Gym Log blog">
        {latestBlogs.map((post, index) => <Link key={post.slug} href={`/blog/${post.slug}`} className="welcome-blog-card">
          <div className="welcome-blog-image"><img src={post.image} alt={post.imageAlt} /></div>
          <div className="welcome-blog-content">
            <div className="welcome-blog-top"><span className="welcome-section-kicker">{index === 0 ? "LATEST FROM THE BLOG" : "FROM THE BLOG"}</span><span className="welcome-open-link">Read article →</span></div>
            <h2>{post.title}</h2>
            <p>{post.description}</p>
          </div>
        </Link>)}
      </section>}


      <p className="welcome-home-footer">Gym Log · Train consistently. Track everything.</p>
    </div>

  </main>;
}
