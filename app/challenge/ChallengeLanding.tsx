import Link from 'next/link';
import {FIRST_CHALLENGE_LABEL} from '../lib/challenge/launch';
import ChallengeAvatar from './ChallengeAvatar';
/** Public content rendered in the initial HTML, before account hydration. No schedule data is exposed. */
export default function ChallengeLanding({newYear=false,launchNotice=false}:{newYear?:boolean;launchNotice?:boolean}){
 return <>
  <section className="glc-hero">
   <span className="glc-hero-meta">FREE · 5–10 MINUTES · NO GYM REQUIRED</span>
   <div className="glc-landing-hero-title"><h2>Five moves.<br/>One daily win.</h2><div className="glc-landing-crew" aria-hidden="true"><ChallengeAvatar index={0}/><ChallengeAvatar index={5}/><ChallengeAvatar index={9}/></div></div>
   <p>Get a new daily fitness challenge every morning. Complete five short activities at home, outdoors or wherever you are, tailored to your experience. Daily Challenge is in beta as we refine the experience.</p>
   {newYear&&<p className="glc-newyear"><strong>Start Strong 2027.</strong> Build a fitness habit one day at a time.</p>}
   {launchNotice&&<p className="glc-launch-note">First daily challenge: {FIRST_CHALLENGE_LABEL} at 5 AM in your selected time zone.</p>}
   <div className="glc-hero-actions"><Link className="glc-primary" href="/account?mode=signup&next=%2Fchallenge">Create free account</Link><Link className="glc-secondary" href="/account?mode=signin&next=%2Fchallenge">Sign in</Link></div>
   <small>Already use Gym Log? Sign in with your existing account.</small><div className="glc-hero-perks"><span>⚡ Earn XP</span><span>🔥 Build streaks</span><span>🏆 Collect badges</span></div>
  </section>
  <div className="glc-landing-content">
   <section className="glc-landing-section" aria-labelledby="how-challenge-works">
    <h2 id="how-challenge-works">How the daily fitness challenge works</h2>
    <ol className="glc-landing-steps">
     <li><h3>Choose your level</h3><p>Beginner, intermediate, advanced or expert. Set movement preferences and optional equipment so activities fit your abilities.</p></li>
     <li><h3>Get five new activities each morning</h3><p>Your challenge drops at 5 AM in your selected time zone. Try short strength, cardio, core and mobility activities with technique guidance and timers when needed.</p></li>
     <li><h3>Check off your wins</h3><p>Complete what you can before midnight. Earn XP for each activity, build streaks by completing all five and collect achievement badges.</p></li>
    </ol>
   </section>
   <section className="glc-landing-section" aria-labelledby="daily-challenge-home">
    <h2 id="daily-challenge-home">A free fitness challenge you can do anywhere</h2>
    <p>No gym membership or fitness equipment required. Activities are bodyweight by default, with accessible alternatives such as wall or knee push-ups, gentle standing movements and modified planks. Some use a sturdy chair, wall or counter for support. Prefer a more challenging variation? Adjust an activity to suit you. You can skip any movement that is unsuitable.</p>
   </section>
   <section className="glc-landing-section glc-landing-faq" aria-labelledby="challenge-faq">
    <h2 id="challenge-faq">Frequently asked questions</h2>
    <div><h3>Is the daily fitness challenge free?</h3><p>Yes. Create a free Gym Log account to receive daily challenges, save your history and earn badges.</p></div>
    <div><h3>Can beginners join without equipment?</h3><p>Yes. Start at beginner level and use bodyweight variations. If you own resistance bands, dumbbells or a pull-up bar, you can optionally include them. Gym machines are not part of the challenge.</p></div>
    <div><h3>How long do I have to complete the challenge?</h3><p>The activities are designed to take about 5–10 minutes total. Finish any time between 5 AM and midnight in your selected time zone.</p></div>
    <div><h3>Do missed days or partial challenges count?</h3><p>Completed activities still earn XP and are saved in your private history. Finish all five to earn a daily win and build a streak. A new challenge arrives the next day.</p></div>
    <div><h3>Can I compete with friends or other members?</h3><p>Join the optional community leaderboard to compare real members' wins, XP and streaks. You can also race the rotating fictional Challenge Crew privately. Your community score stays private unless you opt in.</p></div>
   </section>
   <section className="glc-landing-section glc-landing-more">
    <h2>Ready to make movement a daily habit?</h2>
    <Link className="glc-primary" href="/account?mode=signup&next=%2Fchallenge">Join the free daily challenge</Link>
    <p>Looking for a full workout plan? Browse <Link href="/workout-programs">free workout programs</Link> or the <Link href="/exercises">exercise library</Link>.</p>
   </section>
  </div>
 </>;
}
