"use client";
import {GymIcon} from "./GymIcon";
import {useAppLanguage} from "../lib/interfaceLanguage";
import Link from "next/link";
import ProfilePhotoSettings from "./ProfilePhoto";
import AppNavIcon, {type AppNavIconName} from "./AppNavIcon";
import {localDateKey,validDay,streaksFromDays} from "../lib/personalProgress";
import { useEffect, useMemo, useRef, useState } from "react";
import {loadDefaultWorkoutMode,saveDefaultWorkoutMode,type DefaultWorkoutMode} from "../lib/storage";
import CoachingNotificationPreferences from "./CoachingNotificationPreferences";
import WorkoutScheduleSettings from "./WorkoutScheduleSettings";
import {RestTimerSettings} from "./RestTimerDevice";
import {SharedLinksManager} from "./SharedWorkoutDialog";
import { exportCSV, importCSV } from "../lib/csv";
import { supabase } from "../lib/supabaseClient";
import { fetchLatestBackup, formatBackupDate } from "../lib/backup";
import { ensureTrialStarted, getProStatus, type ProStatus } from "../lib/entitlements";
import { event as gaEvent, trackConfirmedSignup } from "../lib/gtag";

type WeekStart = "sunday" | "monday";

function parseDateKey(key: string) {
  // key: YYYY-MM-DD
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(key);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || !mo || !d) return null;
  // Use a fixed noon time to avoid timezone DST shifts
  return new Date(y, mo - 1, d, 12, 0, 0, 0);
}


type Props = {
  pageMode?: boolean;
  workouts: Record<string, any>;
  setWorkouts: (w: Record<string, any>) => void;
  // Called after explicit data changes (import/restore/delete) so parent can back up once
  onDataSaved?: (nextWorkouts: Record<string, any>) => void;
  onClose: () => void;
  toast: (msg: string) => void;

  // non-pro
  weekStart: WeekStart;
  setWeekStart: (v: WeekStart) => void;

  // from page (kept fresh by auto-backup)
  lastBackupAt: string | null;
};

export default function SettingsModal({
  pageMode=false,
  workouts,
  setWorkouts,
  onDataSaved,
  onClose,
  toast,
  weekStart,
  setWeekStart,
  lastBackupAt,
}: Props) {
  const {language,setLanguage,uiText,locale}=useAppLanguage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [defaultWorkoutMode,setDefaultWorkoutMode]=useState<DefaultWorkoutMode>(loadDefaultWorkoutMode);

  const [closing, setClosing] = useState(false);

  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [ownerAccess,setOwnerAccess]=useState(false);
  useEffect(()=>{let alive=true;setOwnerAccess(false);if(!sessionUserId)return;void(async()=>{try{const {data}=await supabase.auth.getSession();if(data.session?.user.id!==sessionUserId)return;const r=await fetch("/api/owner/access",{headers:{Authorization:"Bearer "+data.session.access_token},cache:"no-store"});const x=await r.json();if(alive&&r.ok)setOwnerAccess(x.owner===true);}catch{}})();return()=>{alive=false}},[sessionUserId]);

  const [authLoading, setAuthLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "reset" | "updatepw">("signin");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Delete account flow
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Backup UI
  const [serverBackupAt, setServerBackupAt] = useState<string | null>(null);
  const [backupLoading, setBackupLoading] = useState(false);

  // Restore flow
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);

  const portalLoginUrl = useMemo(() => {
    return process.env.NEXT_PUBLIC_STRIPE_PORTAL_LOGIN_URL || "";
  }, []);

  const supabaseConfigured = useMemo(() => {
    return Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  }, []);

  const [proStatus, setProStatus] = useState<ProStatus>({ isPro: false, reason: "signed_out" });

  const isPro = Boolean(proStatus?.isPro);
  const trialEndsAt = proStatus?.trialEndsAt ?? null;

  async function refreshProStatus(uid: string | null) {
    if (!uid) {
      setProStatus({ isPro: false, reason: "signed_out" });
      return;
    }
    try {
      await ensureTrialStarted(uid);
      const st = await getProStatus(uid);
      setProStatus(st);
    } catch {
      setProStatus({ isPro: false, reason: "free" });
    }
  }

  useEffect(() => {
    refreshProStatus(sessionUserId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionUserId]);

  const workoutCount = useMemo(() => {
    let total = 0;
    Object.values(workouts ?? {}).forEach((day: any) => {
      const entries = Array.isArray(day?.entries) ? day.entries : day ? [day] : [];
      entries.forEach((e: any) => {
        const has = Boolean(String(e?.title ?? "").trim() || String(e?.notes ?? "").trim());
        if (has) total += 1;
      });
    });
    return total;
  }, [workouts]);

  // ---- PROGRESS STATS (all-time; completed workouts only) ----
  const {bestStreak,totalWorkoutDays,completedWorkoutCount}=useMemo(()=>{
    const dates=Object.keys(workouts||{}).filter(k=>validDay(k)&&k<=localDateKey()).sort();
    let count=0;const active=dates.filter(k=>{const day:any=(workouts as any)[k];const entries=Array.isArray(day?.entries)?day.entries:[day];const done=entries.filter((e:any)=>!!e?.completedAt).length;count+=done;return done>0;});
    const streak=streaksFromDays(active);return {bestStreak:streak.bestStreak,totalWorkoutDays:streak.totalDays,completedWorkoutCount:count};
  },[workouts]);

  // ---- AUTH: load session + listen for changes ----
  useEffect(() => {
    let unsub: { data?: { subscription?: { unsubscribe: () => void } } } | null =
      null;

    async function init() {
      setAuthError(null);

      if (!supabaseConfigured) {
        setSessionEmail(null);
        setSessionToken(null);
        return;
      }

      try {
        const { data } = await supabase.auth.getSession();
        const userEmail = data.session?.user?.email ?? null;
        const userId = data.session?.user?.id ?? null;
        const token = data.session?.access_token ?? null;
        setSessionEmail(userEmail);
        setSessionToken(token);
        setSessionUserId(userId);

        unsub = supabase.auth.onAuthStateChange((event, newSession) => {
          setSessionEmail(newSession?.user?.email ?? null);
          setSessionToken(newSession?.access_token ?? null);
          setSessionUserId(newSession?.user?.id ?? null);
          if (event === "PASSWORD_RECOVERY") {
            setAuthMode("updatepw");
            setAuthMessage("Set a new password to finish resetting your account.");
          }
        });
      } catch {
        setSessionEmail(null);
        setSessionToken(null);
        setAuthError("Could not load auth session.");
      }
    }

    init();

    return () => {
      try {
        unsub?.data?.subscription?.unsubscribe?.();
      } catch {}
    };
  }, [supabaseConfigured]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      const intent = url.searchParams.get("auth") || localStorage.getItem("gym-log-auth-intent") || "";
      const returnTo = url.searchParams.get("returnTo") || "";
      if (returnTo) localStorage.setItem("gym-log-auth-return-to", returnTo);
      if (intent === "signup" || intent === "signin") {
        setAuthMode(intent);
        setAuthMessage(
          intent === "signup"
            ? "Create a free account to unlock instant workout PDF and Excel downloads."
            : "Sign in to unlock instant workout PDF and Excel downloads."
        );
      }
    } catch {}
  }, []);

  // ---- load latest backup timestamp from server (when signed in) ----
  useEffect(() => {
    async function loadBackup() {
      if (!isPro) {
        setServerBackupAt(null);
        return;
      }

      setBackupLoading(true);
      try {
        const row = await fetchLatestBackup();
        setServerBackupAt(row?.updated_at ?? null);
      } catch {
        setServerBackupAt(null);
      } finally {
        setBackupLoading(false);
      }
    }

    loadBackup();
  }, [isPro, lastBackupAt]);

  
async function signInPassword() {
  setAuthError(null);
  setAuthMessage(null);

  if (!supabaseConfigured) {
    setAuthError(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
    return;
  }

  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes("@")) {
    setAuthError("Enter a valid email.");
    return;
  }
  if (!password || password.length < 6) {
    setAuthError("Enter your password (6+ characters).");
    return;
  }

  setAuthLoading(true);
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: trimmed,
      password,
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    toast("Signed in");
    setPassword("");
    setAuthMode("signin");
    try {
      const returnTo = localStorage.getItem("gym-log-auth-return-to") || "";
      localStorage.removeItem("gym-log-auth-return-to");
      localStorage.removeItem("gym-log-auth-intent");
      if (returnTo && returnTo.startsWith("/")&&!returnTo.startsWith("//")&&!returnTo.includes("\\")) {
        window.location.href = returnTo;
        return;
      }
    } catch {}
  } catch {
    setAuthError("Could not sign in.");
  } finally {
    setAuthLoading(false);
  }
}

async function signUpPassword() {
  setAuthError(null);
  setAuthMessage(null);

  if (!supabaseConfigured) {
    setAuthError(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
    return;
  }

  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes("@")) {
    setAuthError("Enter a valid email.");
    return;
  }
  if (!password || password.length < 6) {
    setAuthError("Create a password (6+ characters).");
    return;
  }

  setAuthLoading(true);
  try {
    const origin = typeof window !== "undefined" ? window.location.origin : undefined;

    const { data, error } = await supabase.auth.signUp({
      email: trimmed,
      password,
      options: {
        emailRedirectTo: origin ? `${origin}/?confirmed=1&returnTo=${encodeURIComponent((typeof window !== "undefined" ? localStorage.getItem("gym-log-auth-return-to") : "") || "/")}` : undefined,
      },
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    // GA4 recommended event for account creation
    gaEvent("signup_submitted", {method: "email", audience: "individual"});
    if (data.session?.user?.email_confirmed_at) trackConfirmedSignup(data.session.user, "individual");

    setAuthMessage("Check your email to confirm your free account. After confirming, you’ll return to the workout page and downloads will unlock automatically.");
    setPassword("");
    setAuthMode("signin");
  } catch {
    setAuthError("Could not create account.");
  } finally {
    setAuthLoading(false);
  }
}

async function sendPasswordReset() {
  setAuthError(null);
  setAuthMessage(null);

  if (!supabaseConfigured) {
    setAuthError(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
    return;
  }

  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes("@")) {
    setAuthError("Enter a valid email.");
    return;
  }

  setAuthLoading(true);
  try {
    const origin =
      typeof window !== "undefined" ? window.location.origin : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: origin ? `${origin}/reset` : undefined,
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    setAuthMessage("Password reset email sent. Open the link to set a new password.");
    toast("Reset email sent");
  } catch {
    setAuthError("Could not send password reset email.");
  } finally {
    setAuthLoading(false);
  }
}

async function updatePassword() {
  setAuthError(null);
  setAuthMessage(null);

  if (!supabaseConfigured) return;

  if (!newPassword || newPassword.length < 6) {
    setAuthError("New password must be 6+ characters.");
    return;
  }

  setAuthLoading(true);
  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    setAuthMessage("Password updated. Redirecting home…");
    setNewPassword("");
    toast("Password updated");
    window.setTimeout(() => {
      if (typeof window !== "undefined") window.location.href = "/?reset=success";
    }, 700);
  } catch {
    setAuthError("Could not update password.");
  } finally {
    setAuthLoading(false);
  }
}

  async function signOut() {
    setAuthError(null);
    if (!supabaseConfigured) return;

    try {
      await supabase.auth.signOut();
      toast("Signed out");
    } catch {
      toast("Sign out failed");
    }
  }

  // ---- PRO ACTIONS (gated) ----
  function handleExport() {
    if (!isPro) {
      toast("Pro feature locked. Start Pro in Settings.");
      return;
    }

    exportCSV(workouts);
    toast("Workouts exported");
  }

  function downloadTemplate() {
    if (!isPro) {
      toast("Pro feature locked. Start Pro in Settings.");
      return;
    }

    const template = [
      "date,entry_index,title,notes",
      "2026-01-05,1,Leg Day,Squats 5x5; RDL 3x8",
    ].join("\n");

    const blob = new Blob([template], { type: "text/csv" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "gym-log-template.csv";
    a.click();

    URL.revokeObjectURL(url);
    toast("Template downloaded");
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (!isPro) {
      toast("Pro feature locked. Start Pro in Settings.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    const file = e.target.files?.[0];
    if (!file) return;

    setPendingFile(file);
    setConfirming(true);
  }

  async function handleConfirmImport() {
    if (!isPro) {
      toast("Pro feature locked. Start Pro in Settings.");
      return;
    }

    if (!pendingFile) return;

    try {
      const updated = await importCSV(workouts, pendingFile);

      // IMPORTANT: update state so it persists and triggers local save + auto-backup
      setWorkouts(updated);
      onDataSaved?.(updated);

      toast("Workouts imported");
      setConfirming(false);
      setPendingFile(null);
      if (fileRef.current) fileRef.current.value = "";
      if(!pageMode)requestClose();
    } catch {
      toast("Import failed");
      setConfirming(false);
      setPendingFile(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function cancelImport() {
    setConfirming(false);
    setPendingFile(null);
    if (fileRef.current) fileRef.current.value = "";
    toast("Import cancelled");
  }

  // ---- RESTORE FROM AUTO-BACKUP ----
  async function beginRestore() {
    if (!isPro) {
      toast("Pro feature locked. Start Pro in Settings.");
      return;
    }

    // Only show confirm UI if we have a backup
    const iso = serverBackupAt ?? lastBackupAt;
    if (!iso) {
      toast("No backup available yet");
      return;
    }

    setShowRestoreConfirm(true);
  }

  async function confirmRestore() {
    if (!isPro) {
      toast("Pro feature locked. Start Pro in Settings.");
      return;
    }

    setRestoreBusy(true);
    try {
      const row = await fetchLatestBackup();
      if (!row?.data) {
        toast("No backup found");
        setRestoreBusy(false);
        setShowRestoreConfirm(false);
        return;
      }

      // Overwrite entire calendar
      setWorkouts(row.data);
      onDataSaved?.(row.data);

      toast("Restored from auto-backup");
      setRestoreBusy(false);
      setShowRestoreConfirm(false);
      if(!pageMode)requestClose();
    } catch {
      toast("Restore failed");
      setRestoreBusy(false);
      setShowRestoreConfirm(false);
    }
  }

  function cancelRestore() {
    setShowRestoreConfirm(false);
    toast("Restore cancelled");
  }

  // ---- DELETE ACCOUNT (server + auth) ----
  function clearLocalData() {
    try {
      localStorage.removeItem("gym-log-workouts");
      localStorage.removeItem("gym-log-settings");
      localStorage.removeItem("gym-log-week-start");

      // Supabase stores session under sb-*-auth-token keys
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) keys.push(k);
      }
      keys.forEach((k) => {
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
          localStorage.removeItem(k);
        }
      });
    } catch {}
  }

  async function confirmDeleteAccount() {
    if (!sessionToken) {
      toast("Sign in to delete your account");
      return;
    }

    if (deleteText.trim().toUpperCase() !== "DELETE") {
      toast('Type "DELETE" to confirm');
      return;
    }

    setDeleteBusy(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({confirm:"DELETE"}),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast(body?.error || "Delete failed");
        setDeleteBusy(false);
        return;
      }

      // Sign out + clear
      try {
        await supabase.auth.signOut();
      } catch {}

      clearLocalData();

      toast("Account deleted");
      setDeleteBusy(false);
      setShowDeleteConfirm(false);
      setDeleteText("");
      requestClose();
    } catch {
      toast("Delete failed");
      setDeleteBusy(false);
    }
  }

  // ---- UI helpers ----
  const proDisabledStyle: React.CSSProperties = {
    opacity: 0.45,
    pointerEvents: "none",
    filter: "grayscale(0.15)",
  };

  const prettyBackup = useMemo(() => {
    const iso = serverBackupAt ?? lastBackupAt;
    if (!iso) return null;
    return formatBackupDate(iso);
  }, [serverBackupAt, lastBackupAt]);

  const backupIso = serverBackupAt ?? lastBackupAt;

  const planUi = useMemo(() => {
    const ends = trialEndsAt ? new Date(trialEndsAt) : null;
    const endsLabel = ends && isFinite(ends.getTime()) ? ends.toLocaleDateString(locale) : null;

    if (!sessionUserId) {
      return {
        badge: "Signed out",
        detail: "Sign in to start your 7‑day trial and enable Pro features.",
        cta: "Get Pro",
      };
    }

    if (proStatus.isPro) {
      if (proStatus.reason === "active") {
        return {
          badge: "Pro Active",
          detail: "Cloud backup, restore, CSV tools & media are unlocked.",
          cta: "Manage Pro",
        };
      }
      // trialing (Stripe) or app trial
      return {
        badge: "Pro Trial",
        detail: endsLabel ? (language==="es"?`La prueba termina el ${endsLabel}.`:`Trial ends ${endsLabel}.`) : "Trial active.",
        cta: "View Pro",
      };
    }

    if (trialEndsAt) {
      return {
        badge: "Trial ended",
        detail: endsLabel ? (language==="es"?`La prueba terminó el ${endsLabel}. Mejora tu plan para conservar las copias y las herramientas CSV.`:`Trial ended ${endsLabel}. Upgrade to keep backups + CSV.`) : "Your trial has ended.",
        cta: "Upgrade",
      };
    }

    return {
      badge: "Lite",
      detail: "Unlimited local logging. Upgrade for cloud backups + CSV tools.",
      cta: "Get Pro",
    };
  }, [isPro, proStatus.isPro, proStatus.reason, sessionUserId, trialEndsAt, language, locale]);

  function requestClose() {
    if(pageMode){onClose();return;}
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => onClose(), 170);
  }

  const settingsSections:readonly (readonly [string,string,AppNavIconName])[]=[["account","Account & profile","clients"],["membership","Subscription","settings"],["workouts","Workout preferences","calendar"],["appearance","Appearance","overview"],["notifications","Notifications & coaching","messages"],["data","Backup & data","library"],["privacy","Privacy & security","help"]];
  const [activeSection,setActiveSection]=useState("account");
  useEffect(()=>{
    if(!pageMode)return;
    const oldHash=window.location.hash;
    const valid=["account","membership","workouts","appearance","notifications","data","privacy"];
    if(oldHash.startsWith("#settings-")){
      const id=oldHash.slice("#settings-".length);
      if(valid.includes(id))setActiveSection(id);
      window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
    }
    window.scrollTo(0,0);
  },[pageMode]);
  function selectSettingsSection(id:string){
    setActiveSection(id);
    window.scrollTo(0,0);
  }
  return (
    <div className={pageMode?"settings-page-shell":`overlay ${closing ? "closing" : ""}`}>
      {pageMode&&<><header className="settings-page-heading"><div><h1>{uiText("Settings")}</h1></div><Link href="/" className="settings-back"><GymIcon name="back"/> {uiText("← Back to calendar").replace(/^←\s*/,"")}</Link></header><nav className="settings-page-nav" aria-label={uiText("Settings sections")}>{settingsSections.map(([id,label,icon])=><button type="button" key={id} aria-current={activeSection===id?"location":undefined} aria-controls={"settings-panel-"+id} onClick={()=>selectSettingsSection(id)}><AppNavIcon view={icon}/><span>{uiText(label)}</span></button>)}</nav><div className="settings-mobile-picker"><label htmlFor="settings-section-select">{uiText("Settings section")}</label><select id="settings-section-select" value={activeSection} onChange={e=>selectSettingsSection(e.target.value)}>{settingsSections.map(([id,label])=><option key={id} value={id}>{uiText(label)}</option>)}</select></div></>}
      <div className={pageMode?"settings settings-page-content":`settings settings-scroll ${closing ? "closing" : ""}`}>
        {!pageMode&&<><button className="close" onClick={requestClose} aria-label={uiText("Close settings")}><GymIcon name="close"/></button><h3>{uiText("Settings")}</h3></>}
        <section className="settings-page-section" id={pageMode?"settings-panel-account":undefined} hidden={pageMode&&activeSection!=="account"} aria-label={uiText("Account & profile")}>{pageMode&&<h2>{uiText("Account & profile")}</h2>}<div style={{margin:"12px 0",padding:12,border:"1px solid var(--border)",borderRadius:12}}><label htmlFor="gym-log-language" style={{display:"block",fontWeight:600,marginBottom:8}}>{uiText("App language")}</label><select id="gym-log-language" value={language} onChange={e=>setLanguage(e.target.value==="es"?"es":"en")} style={{width:"100%",padding:10,borderRadius:10,background:"var(--surface)",color:"var(--text)",border:"1px solid var(--border)"}}><option value="en" lang="en">English</option><option value="es" lang="es">Español</option></select><p style={{fontSize:12,color:"var(--muted)",margin:"8px 0 0"}}>{uiText("Language preference is saved on this device. Workout names, exercise names and program content remain unchanged.")}</p></div>
        {/* AUTH SECTION */}
        <div
          style={{
            marginTop: 14,
            padding: 12,
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(0,0,0,0.12)",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            <strong>{uiText("Account access")}</strong>
          </div>

          {!supabaseConfigured && (
            <div style={{ marginTop: 8, fontSize: 13, color: "var(--settings-error, #d35d39)" }}>
              Supabase env vars are missing. Add:
              <div style={{ marginTop: 6, opacity: 0.9 }}>
                <div>NEXT_PUBLIC_SUPABASE_URL</div>
                <div>NEXT_PUBLIC_SUPABASE_ANON_KEY</div>
              </div>
            </div>
          )}

          {sessionEmail ? (
            <div style={{ marginTop: 8, fontSize: 13 }}>
              {uiText("Signed in as")} <strong>{sessionEmail}</strong>
              {sessionUserId&&<ProfilePhotoSettings key={sessionUserId} userId={sessionUserId}/>} {ownerAccess&&<p><Link className="app-link" href="/owner">{uiText("Owner dashboard →").replace(/\s*→$/,"")} <GymIcon name="forward"/></Link></p>}
              <button
                onClick={signOut}
                style={{
                  width: "100%",
                  marginTop: 10,
                  padding: 10,
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "transparent",
                  color: "var(--text)",
                  cursor: "pointer",
                }}
              >
                {uiText("Sign out")}
              </button>
            </div>
          ) : (
            
<>
  <div style={{ marginTop: 8, fontSize: 13, opacity: 0.9 }}>
    {authMode === "signup"
      ? "Create a free account to unlock instant workout PDF and Excel downloads."
      : authMode === "reset"
      ? "Send yourself a password reset email."
      : authMode === "updatepw"
      ? "Set a new password to finish your reset."
      : "Sign in to unlock instant workout downloads, CSV import/export, and auto-backup."}
  </div>

  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
    <button
      onClick={() => {
        setAuthError(null);
        setAuthMessage(null);
        setAuthMode("signin");
      }}
      style={{
        flex: 1,
        padding: 10,
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.15)",
        background: authMode === "signin" ? "rgba(255,87,33,0.14)" : "transparent",
        color: "var(--text)",
        cursor: "pointer",
      }}
      type="button"
    >
      {uiText("Sign in")}
    </button>

    <button
      onClick={() => {
        setAuthError(null);
        setAuthMessage(null);
        setAuthMode("signup");
      }}
      style={{
        flex: 1,
        padding: 10,
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.15)",
        background: authMode === "signup" ? "rgba(255,87,33,0.14)" : "transparent",
        color: "var(--text)",
        cursor: "pointer",
      }}
      type="button"
    >
      {uiText("Free sign up")}
    </button>

    <button
      onClick={() => {
        setAuthError(null);
        setAuthMessage(null);
        setAuthMode("reset");
      }}
      style={{
        flex: 1,
        padding: 10,
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.15)",
        background: authMode === "reset" ? "rgba(255,87,33,0.14)" : "transparent",
        color: "var(--text)",
        cursor: "pointer",
      }}
      type="button"
    >
      {uiText("Reset")}
    </button>
  </div>

  <input
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    placeholder="you@email.com"
    autoComplete="email"
    inputMode="email"
    style={{
      width: "100%",
      marginTop: 12,
      background: "rgba(0,0,0,0.18)",
      border: "1px solid rgba(255,255,255,0.15)",
      color: "var(--text)",
      borderRadius: 10,
      padding: 10,
      fontFamily: "inherit",
    }}
  />

  {(authMode === "signin" || authMode === "signup") && (
    <input
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      placeholder={uiText("Password")}
      type="password"
      autoComplete={authMode === "signup" ? "new-password" : "current-password"}
      style={{
        width: "100%",
        marginTop: 10,
        background: "rgba(0,0,0,0.18)",
        border: "1px solid rgba(255,255,255,0.15)",
        color: "var(--text)",
        borderRadius: 10,
        padding: 10,
        fontFamily: "inherit",
      }}
    />
  )}

  {authMode === "updatepw" && (
    <input
      value={newPassword}
      onChange={(e) => setNewPassword(e.target.value)}
      placeholder={uiText("New password")}
      type="password"
      autoComplete="new-password"
      style={{
        width: "100%",
        marginTop: 10,
        background: "rgba(0,0,0,0.18)",
        border: "1px solid rgba(255,255,255,0.15)",
        color: "var(--text)",
        borderRadius: 10,
        padding: 10,
        fontFamily: "inherit",
      }}
    />
  )}

  {authMode === "signin" && (
    <button
      onClick={signInPassword}
      disabled={!supabaseConfigured || authLoading}
      style={{
        width: "100%",
        marginTop: 10,
        padding: 10,
        borderRadius: 10,
        border: "none",
        background: "#FF5721",
        color: "var(--text)",
        cursor: supabaseConfigured ? "pointer" : "not-allowed",
        opacity: !supabaseConfigured ? 0.6 : 1,
      }}
      type="button"
    >
      {uiText(authLoading ? "Signing in…" : "Sign in")}
    </button>
  )}

  {authMode === "signup" && (
    <button
      onClick={signUpPassword}
      disabled={!supabaseConfigured || authLoading}
      style={{
        width: "100%",
        marginTop: 10,
        padding: 10,
        borderRadius: 10,
        border: "none",
        background: "#FF5721",
        color: "var(--text)",
        cursor: supabaseConfigured ? "pointer" : "not-allowed",
        opacity: !supabaseConfigured ? 0.6 : 1,
      }}
      type="button"
    >
      {uiText(authLoading ? "Creating…" : "Create free account")}
    </button>
  )}

  {authMode === "reset" && (
    <button
      onClick={sendPasswordReset}
      disabled={!supabaseConfigured || authLoading}
      style={{
        width: "100%",
        marginTop: 10,
        padding: 10,
        borderRadius: 10,
        border: "none",
        background: "#FF5721",
        color: "var(--text)",
        cursor: supabaseConfigured ? "pointer" : "not-allowed",
        opacity: !supabaseConfigured ? 0.6 : 1,
      }}
      type="button"
    >
      {uiText(authLoading ? "Sending…" : "Send reset email")}
    </button>
  )}

  {authMode === "updatepw" && (
    <button
      onClick={updatePassword}
      disabled={!supabaseConfigured || authLoading}
      style={{
        width: "100%",
        marginTop: 10,
        padding: 10,
        borderRadius: 10,
        border: "none",
        background: "#FF5721",
        color: "var(--text)",
        cursor: supabaseConfigured ? "pointer" : "not-allowed",
        opacity: !supabaseConfigured ? 0.6 : 1,
      }}
      type="button"
    >
      {uiText(authLoading ? "Updating…" : "Update password")}
    </button>
  )}

  {(authError || authMessage) && (
    <div
      style={{
        marginTop: 10,
        fontSize: 13,
        color: authError ? "var(--settings-error, #d35d39)" : "var(--muted)",
      }}
    >
      {uiText(authError || authMessage || "")}
    </div>
  )}
</>
          )}
        </div>



{pageMode?<Link className="app-link settings-progress-link" href="/progress">{uiText("View My Progress →").replace(/\s*→$/,"")} <GymIcon name="forward"/></Link>:null}{!pageMode&&<>        {/* PROGRESS (all-time) */}
        {(workoutCount > 0 || totalWorkoutDays > 0) && (
          <div
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(0,0,0,0.12)",
              fontSize: 13,
              opacity: 0.95,
            }}
          >
            <strong>{uiText("Progress")}</strong>
            <div style={{ marginTop: 6 }}>🏆 {uiText("Best streak")}: {bestStreak} {uiText("days")}</div>
            <div>📌 {uiText("Completed workouts")}: {completedWorkoutCount}</div>
            <div>📆 {uiText("Training days")}: {totalWorkoutDays}</div><a href="/progress" style={{display:"inline-block",marginTop:8,color:"var(--text)",fontWeight:650}}>{uiText("Open My Progress →").replace(/\s*→$/,"")} <GymIcon name="forward"/></a>
          </div>
        )}

</>}</section><section className="settings-page-section" id={pageMode?"settings-panel-membership":undefined} hidden={pageMode&&activeSection!=="membership"} aria-label={uiText("Subscription")}>{pageMode&&<h2>{uiText("Subscription")}</h2>}
        <div
          style={{
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 14,
            padding: 12,
            background: "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(0,0,0,0.06))",
            margin: "8px 0 14px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ minWidth: 220 }}>
              <div className="badge">
                <span aria-hidden>⚡</span>
                {uiText(planUi.badge)}
              </div>
              <div style={{ marginTop: 8, opacity: 0.85, fontSize: 13, lineHeight: 1.5 }}>{uiText(planUi.detail)}</div>
            </div>

            <a href="/subscribe" className="btn btnPrimary">
              {uiText(planUi.cta)}
              <span aria-hidden style={{ opacity: 0.9 }}>
                <GymIcon name="forward"/>
              </span>
            </a>
          </div>

          {sessionUserId ? (
            <div style={{ marginTop: 10, fontSize: 13, opacity: 0.9 }}>
              <a className="app-link" href="/account/billing">
                {uiText("Manage or cancel subscriptions")}
              </a>
            </div>
          ) : null}
        </div>

</section><section className="settings-page-section" id={pageMode?"settings-panel-workouts":undefined} hidden={pageMode&&activeSection!=="workouts"} aria-label={uiText("Workout preferences")}>{pageMode&&<h2>{uiText("Workout preferences")}</h2>}<p><Link href="/?myPrograms=1" className="app-link">{uiText("My Programs — saved workout plans →").replace(/\s*→$/,"")} <GymIcon name="forward"/></Link></p>
        {/* GENERAL (NON-PRO) */}
        <div
          style={{
            marginTop: 10,
            padding: 12,
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(0,0,0,0.10)",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            <strong>{uiText("General")}</strong>
          </div>

          <a href="/tools" style={{ display: "inline-block", marginTop: 12, padding: "9px 12px", borderRadius: 10, color: "var(--text)", background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.18)", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>{uiText("Open workout tools →").replace(/\s*→$/,"")} <GymIcon name="forward"/></a>

          <div style={{marginTop:16,display:"grid",gap:8}}><strong style={{fontSize:13}}>{uiText("Default workout format")}</strong><p style={{margin:0,fontSize:12,color:"var(--muted)"}}>{uiText("New personal workouts open in Structured by default. Choose Notes if you prefer free-form logging. You can change the format per workout. Trainer-assigned workouts always use structured logging.")}</p><div role="group" aria-label={uiText("Default workout format")} style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{([{value:"plain",title:"Notes",description:"Write workouts freely."},{value:"structured",title:"Structured",description:"Exercises, sets, targets and timers."}] as const).map(x=><button type="button" key={x.value} aria-pressed={defaultWorkoutMode===x.value} onClick={()=>{setDefaultWorkoutMode(x.value);saveDefaultWorkoutMode(x.value)}} style={{textAlign:"left",display:"grid",gap:5,padding:12,borderRadius:10,border:defaultWorkoutMode===x.value?"1px solid var(--accent)":"1px solid var(--border)",background:defaultWorkoutMode===x.value?"rgba(249,115,22,.10)":"var(--surface)",color:"var(--text)",cursor:"pointer"}}><strong>{defaultWorkoutMode===x.value?"✓ ":""}{uiText(x.title)}</strong><small style={{color:"var(--muted)",fontSize:11,lineHeight:1.4}}>{uiText(x.description)}</small></button>)}</div></div>
          <div style={{ marginTop: 10, fontSize: 13, opacity: 0.9 }}>
            {uiText("Week starts on")}
          </div>

          <select
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value as WeekStart)}
            style={{
              width: "100%",
              marginTop: 8,
              background: "rgba(0,0,0,0.18)",
              border: "1px solid rgba(255,255,255,0.15)",
              color: "var(--text)",
              borderRadius: 10,
              padding: 10,
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            <option value="sunday">{uiText("Sunday")}</option>
            <option value="monday">{uiText("Monday")}</option>
          </select>

          <div
            style={{
              marginTop: 8,
              fontSize: 12,
              color: "var(--muted)",
            }}
          >
            {uiText("Saved on this device.")}
          </div>
        </div>

        <WorkoutScheduleSettings />
        <RestTimerSettings />
</section><section className="settings-page-section" id={pageMode?"settings-panel-appearance":undefined} hidden={pageMode&&activeSection!=="appearance"} aria-label={uiText("Appearance")}>{pageMode&&<h2>{uiText("Appearance")}</h2>}
        <div className="settings-appearance-slot" style={{width:"100%"}} />
</section><section className="settings-page-section" id={pageMode?"settings-panel-notifications":undefined} hidden={pageMode&&activeSection!=="notifications"} aria-label={uiText("Notifications & coaching")}>{pageMode&&<h2>{uiText("Notifications & coaching")}</h2>}
        {sessionUserId&&<CoachingNotificationPreferences key={sessionUserId} role="client"/>}
        {/* Trainer connections are available even when the consumer Pro subscription is inactive. */}
        <div style={{ marginTop: 18, padding: 14, border: "1px solid rgba(255,255,255,0.16)", borderRadius: 12 }}>
          <div style={{ fontWeight: 700, marginBottom: 5 }}>{uiText("Trainer connections")}</div>
          <p style={{ fontSize: 13, opacity: .8, margin: "0 0 10px" }}>{uiText("Review trainer access requests and manage connected trainers.")}</p>
          <a href="/trainers/connections" className="app-link" style={{ display: "inline-block", padding: "9px 12px", borderRadius: 8, background: "#ff6b22", color: "#161616", fontWeight: 700 }}>{uiText("View trainer requests")}</a>
        </div>
</section><section className="settings-page-section" id={pageMode?"settings-panel-data":undefined} hidden={pageMode&&activeSection!=="data"} aria-label={uiText("Backup & data")}>{pageMode&&<h2>{uiText("Backup & data")}</h2>}
        {/* AUTO BACKUP */}
        <div style={{ marginTop: 14 }}>
          <div
            style={{
              fontSize: 13,
              color: "var(--muted)",
              marginBottom: 8,
            }}
          >
            {uiText("Auto-backup")}
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(0,0,0,0.10)",
              ...(isPro ? {} : proDisabledStyle),
            }}
          >
            <div style={{ fontSize: 13, opacity: 0.95 }}>
              {backupLoading ? (
                uiText("Loading backup status…")
              ) : prettyBackup ? (
                <>
                  {uiText("Last Backup")} {prettyBackup} ({workoutCount} {uiText("workout logs")})
                </>
              ) : (
                uiText("No backup yet")
              )}
            </div>

            <button
              onClick={beginRestore}
              style={{
                width: "100%",
                marginTop: 10,
                padding: 10,
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.15)",
                background: "transparent",
                color: "var(--text)",
                cursor: "pointer",
                opacity: backupIso ? 1 : 0.6,
              }}
              disabled={!backupIso}
              title={uiText(!backupIso ? "No backup available yet" : "Restore from auto-backup")}
            >
              {uiText("Restore from auto-backup")}
            </button>

            {!isPro && (
              <div
                style={{
                  marginTop: 8,
                  fontSize: 12,
                  color: "var(--muted)",
                }}
              >
                {uiText("Sign in below to enable auto-backup & restore.")}
              </div>
            )}
          </div>

          {/* RESTORE CONFIRM */}
          {showRestoreConfirm && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                borderRadius: 10,
                background: "rgba(255,87,33,0.12)",
                fontSize: 13,
                border: "1px solid rgba(255,87,33,0.25)",
              }}
            >
              <strong>{uiText("Restore from backup?")}</strong>
              <p style={{ margin: "6px 0" }}>
                {uiText("This will overwrite your entire calendar with the latest cloud backup")}{" "}
                {prettyBackup ? (
                  <>
                    {uiText("from")} <strong>{prettyBackup}</strong>
                  </>
                ) : (
                  uiText("from your latest backup")
                )}
                . {uiText("We recommend exporting CSV first.")}
              </p>

              <button
                onClick={confirmRestore}
                disabled={restoreBusy}
                style={{
                  width: "100%",
                  marginTop: 8,
                  background: "#FF5721",
                  color: "var(--text)",
                  border: "none",
                  padding: 10,
                  borderRadius: 10,
                  cursor: "pointer",
                  opacity: restoreBusy ? 0.8 : 1,
                }}
              >
                {uiText(restoreBusy ? "Restoring…" : "Confirm restore")}
              </button>

              <button
                onClick={cancelRestore}
                disabled={restoreBusy}
                style={{
                  width: "100%",
                  marginTop: 8,
                  background: "transparent",
                  color: "var(--text)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  padding: 10,
                  borderRadius: 10,
                  cursor: "pointer",
                }}
              >
                {uiText("Cancel")}
              </button>
            </div>
          )}
        </div>

        {/* PRO FEATURES */}
        <div style={{ marginTop: 14 }}>
          <div
            style={{
              fontSize: 13,
              color: "var(--muted)",
              marginBottom: 8,
            }}
          >
            {uiText("Pro features")}
          </div>

          <div style={!isPro ? proDisabledStyle : undefined}>
            <button onClick={handleExport}>{uiText("Export workouts (CSV)")}</button>
            <button onClick={downloadTemplate}>{uiText("Download CSV template")}</button>

            <label style={{ display: "block", marginTop: 14, fontSize: 13 }}>
              {uiText("Import workouts (CSV)")}
            </label>

            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
            />
          </div>

          {!isPro && (
            <div style={{ marginTop: 10, fontSize: 13, color: "var(--muted)" }}>
              {uiText("Sign in above to unlock these.")}
            </div>
          )}
        </div>

        {/* CONFIRM IMPORT */}
        {confirming && (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 10,
              background: "rgba(255,87,33,0.12)",
              fontSize: 13,
              border: "1px solid rgba(255,87,33,0.25)",
            }}
          >
            <strong>{uiText("Warning")}</strong>
            <p style={{ margin: "6px 0" }}>
              {uiText("Importing will overwrite existing workouts for matching dates. This cannot be undone.")}
            </p>

            <button
              style={{
                width: "100%",
                marginTop: 8,
                background: "#FF5721",
                color: "var(--text)",
                border: "none",
                padding: 10,
                borderRadius: 10,
                cursor: "pointer",
              }}
              onClick={handleConfirmImport}
            >
              {uiText("Confirm Import")}
            </button>

            <button
              style={{
                width: "100%",
                marginTop: 8,
                background: "transparent",
                color: "var(--text)",
                border: "1px solid rgba(255,255,255,0.15)",
                padding: 10,
                borderRadius: 10,
                cursor: "pointer",
              }}
              onClick={cancelImport}
            >
              {uiText("Cancel")}
            </button>
          </div>
        )}

</section><section className="settings-page-section" id={pageMode?"settings-panel-privacy":undefined} hidden={pageMode&&activeSection!=="privacy"} aria-label={uiText("Privacy & security")}>{pageMode&&<h2>{uiText("Privacy & security")}</h2>}
        {sessionUserId&&<SharedLinksManager key={sessionUserId}/> }
        {/* DANGER ZONE */}
        <div style={{ marginTop: 18 }}>
          <div
            style={{
              fontSize: 13,
              color: "var(--muted)",
              marginBottom: 8,
            }}
          >
            {uiText("Danger zone")}
          </div>

          <div style={!sessionUserId ? proDisabledStyle : undefined}>
            {!showDeleteConfirm ? (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                style={{
                  width: "100%",
                  marginTop: 0,
                  padding: 10,
                  borderRadius: 10,
                  border: "1px solid rgba(255,87,33,0.35)",
                  background: "rgba(255,87,33,0.12)",
                  color: "var(--text)",
                  cursor: "pointer",
                }}
              >
                {uiText("Delete account & server data")}
              </button>
            ) : (
              <div
                style={{
                  marginTop: 0,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid rgba(255,87,33,0.35)",
                  background: "rgba(255,87,33,0.10)",
                }}
              >
                <div style={{ fontSize: 13, marginBottom: 8 }}>
                  {uiText("This immediately cancels all recurring Gym Log subscriptions, including trainer and AI plans, and permanently deletes your account and server data. Cancellation is verified before deletion. Download your data first if you want a copy.")}
                </div>

                <div style={{ fontSize: 13, marginTop: 10, opacity: 0.9 }}>
                  {uiText("Type")} <strong>DELETE</strong> {uiText("to confirm:")}
                </div>

                <input
                  value={deleteText}
                  onChange={(e) => setDeleteText(e.target.value)}
                  placeholder="DELETE"
                  style={{
                    width: "100%",
                    marginTop: 8,
                    background: "rgba(0,0,0,0.18)",
                    border: "1px solid rgba(255,255,255,0.15)",
                    color: "var(--text)",
                    borderRadius: 10,
                    padding: 10,
                    fontFamily: "inherit",
                  }}
                />

                <button
                  onClick={confirmDeleteAccount}
                  disabled={deleteBusy}
                  style={{
                    width: "100%",
                    marginTop: 10,
                    background: "#FF5721",
                    color: "var(--text)",
                    border: "none",
                    padding: 10,
                    borderRadius: 10,
                    cursor: "pointer",
                    opacity: deleteBusy ? 0.8 : 1,
                  }}
                >
                  {uiText(deleteBusy ? "Deleting…" : "Confirm delete")}
                </button>

                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteText("");
                  }}
                  style={{
                    width: "100%",
                    marginTop: 8,
                    background: "transparent",
                    color: "var(--text)",
                    border: "1px solid rgba(255,255,255,0.15)",
                    padding: 10,
                    borderRadius: 10,
                    cursor: "pointer",
                  }}
                >
                  {uiText("Cancel")}
                </button>
              </div>
            )}
          </div>

          {!sessionUserId && (
            <div style={{ marginTop: 10, fontSize: 13, color: "var(--muted)" }}>
              {uiText("Sign in above to manage your account.")}
            </div>
          )}
        </div>

        {/* Footer links + version */}
        <div
          style={{
            marginTop: 16,
            paddingTop: 12,
            borderTop: "1px solid rgba(255,255,255,0.10)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div className="settings-legal-links" style={{ display: "grid", gap: 10, width: "100%" }}>
            <a className="app-link" href="/terms">
              {uiText("Terms")}
            </a>
            <a className="app-link" href="/privacy">
              {uiText("Privacy")}
            </a>
          </div>

          <div style={{ width: "100%", fontSize: 12, opacity: 0.7, letterSpacing: 0.2 }}>{uiText("Version")} {process.env.NEXT_PUBLIC_APP_VERSION || "2.2"}</div>
        </div>
</section>
      </div>
    </div>
  );
}
