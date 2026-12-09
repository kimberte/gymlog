"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { ensureTrialStarted, getProStatus, type ProStatus } from "../lib/entitlements";

function fmtDate(iso?: string | null) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

function daysUntil(iso?: string | null) {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  const now = Date.now();
  if (!isFinite(end)) return null;
  const diff = end - now;
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return days;
}

function withParams(base: string, params: Record<string, string>) {
  const u = new URL(base);
  Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
  return u.toString();
}

export default function SubscribeClient() {
  const [loading, setLoading] = useState(true);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [pro, setPro] = useState<ProStatus | null>(null);

  const monthlyBase =
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_MONTHLY ||
    "https://buy.stripe.com/fZu7sNb8s9fA6lG1xCb7y02";
  const yearlyBase =
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_YEARLY ||
    "https://buy.stripe.com/5kQ28ta4o63oh0ka48b7y03";

  // Stripe Customer Portal login link (Dashboard → Customer portal → Login link)
  const portalLoginUrl =
    process.env.NEXT_PUBLIC_STRIPE_PORTAL_LOGIN_URL ||
    "";

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user ?? null;
        if (cancelled) return;

        setSessionEmail(user?.email ?? null);
        setUserId(user?.id ?? null);

        if (user?.id) {
          await ensureTrialStarted(user.id);
          const st = await getProStatus(user.id);
          if (!cancelled) setPro(st);
        } else {
          setPro({ isPro: false, reason: "signed_out" });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const trialEndsAt = pro?.trialEndsAt ?? null;
  const trialDaysLeft = useMemo(() => daysUntil(trialEndsAt), [trialEndsAt]);
  const trialExpired = useMemo(() => {
    if (!pro) return false;
    if (pro.isPro) return false;
    return pro.reason === "free" && Boolean(pro.trialEndsAt);
  }, [pro]);

  const monthlyUrl = useMemo(() => {
    if (!monthlyBase) return "";
    if (!sessionEmail || !userId) return monthlyBase;
    return withParams(monthlyBase, {
      // Stripe Payment Link URL params
      prefilled_email: sessionEmail,
      client_reference_id: userId,
      // success redirect (also configurable in Stripe dashboard)
      redirect_url: "https://gymlogapp.com/pro-confirmed",
    });
  }, [monthlyBase, sessionEmail, userId]);

  const yearlyUrl = useMemo(() => {
    if (!yearlyBase) return "";
    if (!sessionEmail || !userId) return yearlyBase;
    return withParams(yearlyBase, {
      prefilled_email: sessionEmail,
      client_reference_id: userId,
      redirect_url: "https://gymlogapp.com/pro-confirmed",
    });
  }, [yearlyBase, sessionEmail, userId]);

  const statusLabel = useMemo(() => {
    if (!pro) return "";
    if (pro.isProPlus) return "Pro+ Active";
    if (pro.isPro) return pro.reason === "active" ? "Pro Active" : "Pro Trial";
    if (trialExpired) return "Trial Ended";
    return pro.reason === "signed_out" ? "Signed out" : "Free";
  }, [pro, trialExpired]);

  const signUpUrl="/?auth=signup&returnTo=%2Fsubscribe";
  const signInUrl="/?auth=signin&returnTo=%2Fsubscribe";
  const paid=pro?.reason==="active";
  return <section className="pro-account-card" aria-labelledby="subscribe-status">
    <div className="pro-account-top"><div><h3 id="subscribe-status">Your membership</h3><p>{loading?"Checking your account…":sessionEmail?"Signed in as "+sessionEmail:"Register or sign in to start your trial or upgrade."}</p></div><span className="pro-account-tag">{loading?"Checking…":statusLabel}</span></div>
    {!loading&&userId&&<div className="pro-account-notice"><p>{pro?.isProPlus?"Your Pro+ subscription is active.":paid?"Your Pro subscription is active.":pro?.isPro?"Pro is available during your trial.":trialExpired?"Your trial has ended. Free workout logging is still available.":"Your free account is ready."}{trialEndsAt&&pro?.isPro?" Trial ends "+fmtDate(trialEndsAt)+(trialDaysLeft!==null?" · "+Math.max(0,trialDaysLeft)+" days left":"")+".":""}</p>{pro?.isProPlus?<a className="pro-outline" href="/ai-upgrade?mode=individual">Manage Pro+ subscription</a>:portalLoginUrl&&<a className="pro-outline" href={portalLoginUrl} target="_blank" rel="noreferrer">Manage subscription / cancel</a>}{pro?.isPro&&<a className="pro-outline" href="/progress/media">Open private journal →</a>}</div>}
    {!loading&&!userId&&<div className="pro-account-notice"><p>Try Pro with a free account. No payment details are needed for the app-managed trial.</p><a className="pro-primary" href={signUpUrl}>Create free account →</a><a className="pro-outline" href={signInUrl}>Already registered? Sign in</a></div>}
    <div className="pro-prices">
      <article className="pro-price-card"><h4>Gym Log Free</h4><div className="pro-price">$0 <small>forever</small></div><p>Unlimited local workouts, programs and free progress tracking.</p><a className="pro-outline" href={userId?"/":signUpUrl}>Start free</a></article>
      <article className="pro-price-card"><h4>Pro Monthly</h4><div className="pro-price">$1.99 <small>CAD / month</small></div><p>All Pro benefits. Monthly subscription.</p><a className="pro-outline" aria-disabled={loading||paid||!monthlyUrl} href={loading||paid?"#plans":userId?monthlyUrl:signUpUrl}>{paid?"Pro active":userId?"Subscribe monthly":"Register to start"}</a></article>
      <article className="pro-price-card yearly"><div className="pro-price-label">LOWER ANNUAL COST</div><h4>Pro Yearly</h4><div className="pro-price">$9.99 <small>CAD / year</small></div><p>All Pro benefits. One annual payment.</p><a className="pro-primary" aria-disabled={loading||paid||!yearlyUrl} href={loading||paid?"#plans":userId?yearlyUrl:signUpUrl}>{paid?"Pro active":userId?"Subscribe yearly":"Register to start"}</a></article>
    </div>
    <p className="pro-account-help">Checkout confirms the final price, currency and applicable taxes. If your membership status does not update after payment, refresh or contact <a href="mailto:info@gymlogapp.com">info@gymlogapp.com</a>.</p>
  </section>;
}
