import "./globals.css";
import "./light-theme.css";
import "./brand-theme.css";
import "./hide-community.css";
import "./marketing-light.css";
import "./design.css";
import { Poppins } from "next/font/google";
import { Suspense } from "react";
import Script from "next/script";
import type { Metadata, Viewport } from "next";
import Analytics from "./components/Analytics";
import EngagementHeartbeat from "./components/EngagementHeartbeat";
import SiteBrandHeader from "./components/SiteBrandHeader";
import ConsumerAccess from "./components/ConsumerAccess";
import ThemeControl, { ToolTimerProvider } from "./components/ThemeControl";
import {PROGRAMS} from "./lib/programs";
const programCount=new Set(PROGRAMS.map(p=>p.slug)).size;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.gymlogapp.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Gym Log – Free Fitness Calendar & Workout Tracker",
    template: "%s | Gym Log",
  },
  description:
    `Free workout tracker for iPhone, Android, tablet and desktop. Log workouts, plan your training and choose from ${programCount} free workout programs. No app-store download required.`,
  applicationName: "Gym Log",
  keywords: [
    "workout log",
    "gym log",
    "workout calendar",
    "fitness calendar",
    "workout planner",
    "workout reminders",
    "workout scheduling",
    "gym tracker",
    "strength training",
    "fitness journal",
    "PWA workout tracker",
    "web workout tracker",
    "workout app for desktop and phone",
    "workout templates",
    "push pull legs workout",
    "5x5 workout",
    "upper lower split",
  ],
  alternates: { canonical: "/" },
  icons: {
    icon: [
      { url: "/gym-log-icon.svg?v=3", type: "image/svg+xml" },
      
    ],
    apple: [{ url: "/brand-icon.png?v=4", sizes: "512x512", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Gym Log",
    title: "Gym Log – Free Fitness Calendar & Workout Tracker",
    description: `Log workouts in your browser on phone, tablet or desktop. Free fitness calendar with ${programCount} free workout programs. Add Gym Log to your home screen; no app-store download required.`,
  },
  twitter: {
    card: "summary",
    title: "Gym Log – Free Fitness Calendar & Workout Tracker",
    description: `Schedule workouts, get push reminders, reschedule training and log your progress. Free fitness calendar with ${programCount} free workout programs for strength, muscle building, home training and cardio.`,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#FF6A00" };

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600"] });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-ZH7HXDVP1X";

  return (
    <html lang="en">
      <head>
        <Script id="auth-return-intent" strategy="beforeInteractive">{`try{var q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1));var t=h.get('type')||q.get('type');if(t)document.documentElement.dataset.glAuthReturn=t;if(h.has('access_token')&&h.has('refresh_token'))document.documentElement.dataset.glAuthHadTokens='1';if(h.has('error')||q.has('error'))document.documentElement.dataset.glAuthError='1'}catch(e){}`}</Script>
        <Script id="shared-workout-token-init" strategy="beforeInteractive">{`try{if(location.pathname==="/shared/workout"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(location.hash.slice(1))){sessionStorage.setItem("gym-log-shared-view-v1",location.hash.slice(1));history.replaceState(null,"",location.pathname+location.search)}}catch(e){}`}</Script>
        <Script id="theme-init" strategy="beforeInteractive">
          {`try{var t=localStorage.getItem('gym-log-theme')==='dark'?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t}catch(e){document.documentElement.dataset.theme='light'}`}
        </Script>
        <Script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3165991934235457" crossOrigin="anonymous" />
        {GA_ID ? (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="gtag-init" strategy="beforeInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments)};window.gtag=window.gtag||gtag;gtag('js',new Date());gtag('config','${GA_ID}',{send_page_view:false});`}
            </Script>
          </>
        ) : null}
      </head>
      <body className={poppins.className}>
        <ConsumerAccess>
          <SiteBrandHeader />
          <ToolTimerProvider>
            {children}
          </ToolTimerProvider>
        </ConsumerAccess>
        <ThemeControl />
        <Suspense fallback={null}><Analytics /><EngagementHeartbeat /></Suspense>
      </body>
    </html>
  );
}
