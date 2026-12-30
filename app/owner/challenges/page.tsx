import {notFound} from 'next/navigation';
import {challengeMode} from '../../lib/challenge/access';
import ChallengeManager from './ChallengeManager';
import '../owner.css';
import './manager.css';
export const dynamic='force-dynamic';
export const metadata={title:'Challenge Manager | Gym Log owner dashboard',robots:{index:false,follow:false}};
export default function Page(){if(!challengeMode())notFound();return <ChallengeManager/>;}
