import "server-only";
import {liveAiEnabled,liveAiEntitlementsEnabled} from "./aiLiveBilling";
export function aiRelease(){
 const preview=process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="preview/ai-builder-v1"&&process.env.GYMLOG_AI_TEST_ENABLED==="true";
 if(preview)return {environment:"sandbox" as const,offer:true,builder:true};
 const live=liveAiEntitlementsEnabled();
 const builder=live&&liveAiEnabled("generation")&&Boolean(process.env.GYMLOG_AI_LIVE_GATEWAY_KEY);
 const offer=builder&&liveAiEnabled("checkout")&&Boolean(process.env.GYMLOG_AI_LIVE_PORTAL_CONFIGURATION_ID?.startsWith("bpc_"));
 return {environment:live?"live" as const:"disabled" as const,offer,builder};
}
