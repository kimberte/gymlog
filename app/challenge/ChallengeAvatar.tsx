import {avatarIndex} from '../lib/challenge/game';
/** Decorative original avatar art; interactive labels are provided by the parent. */
export default function ChallengeAvatar({index,seed='gym-log'}:{index?:number|null;seed?:string}){
 const i=avatarIndex(index,seed);
 return <span className="glc-avatar" aria-hidden="true" style={{backgroundPosition:`${(i%4)*100/3}% ${Math.floor(i/4)*100/3}%`}}/>;
}
