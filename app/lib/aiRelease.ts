import "server-only";
import {liveAiEnabled,liveAiEntitlementsEnabled} from "./aiLiveBilling";
export function aiRelease(){
 if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="release/ai-customer-integration")return {environment:"sandbox" as const,offer:true,builder:false};
 const live=liveAiEntitlementsEnabled();
 const builder=live&&liveAiEnabled("generation")&&Boolean(process.env.GYMLOG_AI_LIVE_GATEWAY_KEY);
 const offer=builder&&liveAiEnabled("checkout")&&Boolean(process.env.GYMLOG_AI_LIVE_PORTAL_CONFIGURATION_ID?.startsWith("bpc_"));
 return {environment:live?"live" as const:"disabled" as const,offer,builder};
}
