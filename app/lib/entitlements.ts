// app/lib/entitlements.ts
"use client";

import { supabase } from "./supabaseClient";
import { trialWindow } from "./individualTrial";

export type ProStatus = {
  isPro: boolean;
  isProPlus?: boolean;
  paidPeriodEndsAt?: string | null;
  reason: "active" | "trialing" | "trial" | "free" | "signed_out";
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
  subscriptionStatus?: string | null;
};

// Legacy callers remain compatible; trial starts are assigned by verified identity in the database.
export async function ensureTrialStarted(_userId: string) { }

export async function getProStatus(userId?: string | null): Promise<ProStatus> {
  if (!userId) return { isPro: false, reason: "signed_out" };

  // 1) Paid subscription via webhooks
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("status, trial_end, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();

  const status = (sub?.status ?? null) ? String(sub!.status) : null;
  const now=Date.now();
  const paidActive=status==="active"&&(!sub?.current_period_end||Date.parse(sub.current_period_end)>now);
  const stripeTrialActive=status==="trialing"&&Date.parse(sub?.trial_end||"")>now;
  if (paidActive || stripeTrialActive) {
    return {
      isPro: true,
      reason: paidActive ? "active" : "trialing",
      subscriptionStatus: status,
      trialEndsAt: (sub?.trial_end ?? null) as any,
    };
  }

  // Separate Pro+ subscription: never overwrite or revoke the legacy Pro or trial record.
  // The server verifies the signed-in user and the current paid live invoice.
  try {
    const {data}=await supabase.auth.getSession();
    const session=data.session;
    if(session?.user.id===userId&&session.access_token){
      const response=await fetch("/api/ai-billing/entitlement",{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store",signal:AbortSignal.timeout(15000)});
      if(response.ok){
        const paid=await response.json();
        if(paid.isProPlus===true)return {isPro:true,isProPlus:true,reason:"active",subscriptionStatus:"active",paidPeriodEndsAt:paid.periodEnd??null};
      }
    }
  }catch{/* Preserve the existing app-managed trial even when Pro+ is unavailable. */}

  // Database-issued start, based on verified identity and the one-time rollout.
  const {data,error}=await supabase.rpc("gl_individual_trial_window");
  const window=error?null:trialWindow(typeof data==="string"?data:null);
  return {isPro:Boolean(window?.active),reason:window?.active?"trial":"free",trialStartedAt:window?.startedAt??null,trialEndsAt:window?.endsAt??null};
}
