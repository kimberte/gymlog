"use client";

export const META_PIXEL_ID = "578414650822845";
const CONSENT_KEY = "gym-log-meta-ads-consent-v1";
type Conversion = "Lead" | "CompleteRegistration" | "StartTrial";
type PixelQueue = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[][];
  push?: PixelQueue;
  loaded?: boolean;
  version?: string;
  disablePushState?: boolean;
};
type PixelWindow = Window & { fbq?: PixelQueue; _fbq?: PixelQueue };

let initialized = false;
let lastPageView = "";
const campaignKeys = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_term", "utm_content", "fbclid", "gclid", "gbraid", "wbraid", "dclid"]);
const safePaths = new Set(["/", "/trainers", "/account", "/trainers/start"]);

export function metaConsent(): "allow" | "deny" | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === "allow" || value === "deny" ? value : null;
  } catch { return null; }
}
export function setMetaConsent(allow: boolean): boolean {
  if (typeof window === "undefined") return false;
  try { window.localStorage.setItem(CONSENT_KEY, allow ? "allow" : "deny"); }
  catch { return false; }
  if (!allow) suspendMetaPixel();
  return true;
}

// Only generic marketing/registration routes. Never share auth credentials,
// private workout URLs, free-form fields, or nested return URLs with ad tools.
export function isMetaSafeUrl(url: URL): boolean {
  if (!safePaths.has(url.pathname)) return false;
  if (url.hash && (!["/", "/trainers"].includes(url.pathname) || !/^#[a-zA-Z][a-zA-Z0-9-]{0,60}$/.test(url.hash))) return false;
  for (const [key, value] of url.searchParams) {
    if (campaignKeys.has(key) && /^[a-zA-Z0-9_.~ +%-]{1,200}$/.test(value)) continue;
    if (url.pathname === "/account" && key === "mode" && ["signup", "signin", "reset"].includes(value)) continue;
    if (url.pathname === "/account" && key === "confirmed" && value === "1") continue;
    if (url.pathname === "/account" && key === "next" && ["/", "/trainers", "/trainers/start", "/trainers/live"].includes(value)) continue;
    return false;
  }
  return true;
}
function safeContext(): boolean {
  try {
    const current = new URL(window.location.href);
    if (!isMetaSafeUrl(current)) return false;
    if (!document.referrer) return true;
    const ref = new URL(document.referrer);
    return ref.origin === current.origin ? isMetaSafeUrl(ref) : ref.pathname === "/" && !ref.search && !ref.hash;
  } catch { return false; }
}
function ensureMetaPixel(): PixelQueue | undefined {
  if (typeof window === "undefined" || metaConsent() !== "allow" || !safeContext()) return;
  const w = window as PixelWindow;
  if (initialized && w.fbq) {
    w.fbq("consent", "grant");
    return w.fbq;
  }
  // Do not interfere with an unrelated existing installation.
  if (w.fbq) return;
  const queue: PixelQueue = (...args: unknown[]) => {
    if (queue.callMethod) queue.callMethod.apply(queue, args);
    else queue.queue?.push(args);
  };
  queue.push = queue;
  queue.loaded = true;
  queue.version = "2.0";
  queue.queue = [];
  queue.disablePushState = true;
  w.fbq = w._fbq = queue;
  queue("consent", "grant");
  queue("set", "autoConfig", false, META_PIXEL_ID);
  queue("init", META_PIXEL_ID);
  initialized = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  return queue;
}
export function suspendMetaPixel() {
  if (typeof window === "undefined" || !initialized) return;
  (window as PixelWindow).fbq?.("consent", "revoke");
  lastPageView = "";
}
export function prepareMetaPixel(pageView: boolean) {
  try {
    const pixel = ensureMetaPixel();
    if (!pixel) return;
    const page = window.location.pathname + window.location.search;
    if (pageView && lastPageView !== page) {
      pixel("trackSingle", META_PIXEL_ID, "PageView");
      lastPageView = page;
    }
  } catch { /* measurement must not disrupt the app */ }
}
export function trackMetaConversion(event: Conversion) {
  try {
    const pixel = ensureMetaPixel();
    if (pixel) pixel("trackSingle", META_PIXEL_ID, event);
  } catch { /* measurement must not disrupt account or trial activation */ }
}
