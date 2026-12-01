/* eslint-disable @typescript-eslint/no-explicit-any */

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-ZH7HXDVP1X";

type GtagEventParams = Record<string, any>;

export function pageview(url: string) {
  if (typeof window === "undefined") return;
  if (!GA_ID) return;
  const gtag = (window as any).gtag as undefined | ((...args: any[]) => void);
  if (!gtag) return;
  gtag("event", "page_view", { page_location: url });
}

export function event(action: string, params: GtagEventParams = {}) {
  if (typeof window === "undefined" || !GA_ID) return false;
  const gtag = (window as any).gtag as undefined | ((...args: any[]) => void);
  if (!gtag) return false;
  gtag("event", action, params);
  return true;
}

/** Shared browser-level deduplication for confirmed account creation. */
export function trackConfirmedSignup(user: {id: string; email_confirmed_at?: string | null}, audience: "trainer" | "individual") {
  if (typeof window === "undefined" || !user.email_confirmed_at) return false;
  const elapsed = Date.now() - Date.parse(user.email_confirmed_at);
  if (!Number.isFinite(elapsed) || elapsed < -300000 || elapsed > 86400000) return false;
  const key = "gym-log-signup-conversion:" + user.id;
  try {
    if (localStorage.getItem(key)) return false;
    if (!event("sign_up", {method: "email", audience})) return false;
    localStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}
