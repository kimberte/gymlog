/** Small, consistent CSS icons for the challenge UI; always paired with a text label. */
export type ChallengeIconName='video'|'external'|'chevron'|'back'|'clock'|'play'|'pause'|'reset'|'close'|'check'|'minus';
export default function ChallengeIcon({name}:{name:ChallengeIconName}){
 return <span className={'glc-icon icon-'+name} aria-hidden="true"/>;
}
