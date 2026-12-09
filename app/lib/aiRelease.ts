import "server-only";
import {liveAiEnabled,liveAiEntitlementsEnabled} from "./aiLiveBilling";
export function aiRelease(){
 const live=liveAiEntitlementsEnabled();
 const builder=live&&liveAiEnabled("generation")&&Boolean(process.env.GYMLOG_AI_LIVE_GATEWAY_KEY);
 const offer=builder&&liveAiEnabled("checkout")&&Boolean(process.env.GYMLOG_AI_LIVE_PORTAL_CONFIGURATION_ID?.startsWith("bpc_"));
 return {environment:live?"live" as const:"disabled" as const,offer,builder};
}
