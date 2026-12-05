"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");

  const recoveryUid = useRef<string|null>(null);
  const started = useRef(false);
  useEffect(() => {
    if(started.current)return;started.current=true;
    const invalid=()=>{setStatus("invalid");setReady(false);setMsg("This password reset link is invalid or has expired. Please request a new one.");};
    const q=new URLSearchParams(window.location.search),h=new URLSearchParams(window.location.hash.slice(1));
    const kind=h.get("type")||q.get("type")||document.documentElement.dataset.glAuthReturn||"";
    const token=h.get("token_hash")||q.get("token_hash");
    const hadTokens=(h.has("access_token")&&h.has("refresh_token"))||document.documentElement.dataset.glAuthHadTokens==="1";
    const failed=q.has("error")||h.has("error")||document.documentElement.dataset.glAuthError==="1";
    void(async()=>{
      try{
        if(failed)return invalid();
        if(kind==="signup"||kind==="email"||kind==="magiclink"){
          const {data,error}=await supabase.auth.getSession();
          if(!error&&data.session?.user)window.location.replace("/account?confirmed=1");
          else invalid();return;
        }
        if(kind!=="recovery")return invalid();
        if(token){
          window.history.replaceState(null,"","/reset");
          const {data,error}=await supabase.auth.verifyOtp({token_hash:token,type:"recovery"});
          if(error||!data.session)return invalid();
        }else{
          // An existing ordinary session is not evidence of a valid recovery link.
          if(!hadTokens)return invalid();
          const {error}=await supabase.auth.initialize();
          if(error)return invalid();
        }
        const {data:session,error:se}=await supabase.auth.getSession();
        const {data:{user},error}=await supabase.auth.getUser();
        if(se||error||!session.session||!user||session.session.user.id!==user.id)return invalid();
        recoveryUid.current=user.id;setReady(true);setStatus("ready");setMsg(null);
      }catch{return invalid();}
    })();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if(!ready||!recoveryUid.current||busy)return;

    if (pw1.length < 8) {
      setMsg("Password must be at least 8 characters.");
      return;
    }
    if (pw1 !== pw2) {
      setMsg("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||user?.id!==recoveryUid.current)throw Error("Your recovery session changed. Request another reset email.");
      const { error } = await supabase.auth.updateUser({ password: pw1 });
      if (error) throw error;

      setMsg("Password updated. Signing you in…");
      let next="/";try{const saved=sessionStorage.getItem("gym-log-password-reset-next");sessionStorage.removeItem("gym-log-password-reset-next");if(saved&&saved.startsWith("/")&&!saved.startsWith("//")&&!saved.includes("\\")&&new URL(saved,window.location.origin).origin===window.location.origin&& !saved.startsWith("/reset")&&!saved.startsWith("/account"))next=saved;}catch{}
      const {data}=await supabase.auth.getSession();
      window.location.replace(data.session?next:"/account?mode=signin&next="+encodeURIComponent(next));
    } catch (e: any) {
      setMsg(e?.message || "Failed to update password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: 16, minHeight: "100dvh" }}>
      <div style={{ maxWidth: 520, margin: "0 auto", paddingTop: 24 }}>
        <button
          type="button"
          onClick={() => {
            window.location.href = "/";
          }}
          style={{
            marginBottom: 16,
            padding: "10px 14px",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(255,255,255,0.04)",
            color: "var(--text)",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Back to homepage
        </button>

        <h1 style={{ margin: "6px 0 10px" }}>Reset password</h1>

        {status === "checking" && (
          <div style={{ opacity: 0.8 }}>Checking your reset link…</div>
        )}

        {status === "invalid" && (
          <div style={{ opacity: 0.9, display: "grid", gap: 12 }}>
            <div>{msg}</div>
            <div style={{ opacity: 0.75 }}><a href="/account?mode=reset">Request a new password reset email →</a></div>
          </div>
        )}

        {status === "ready" && ready && (
          <form onSubmit={onSubmit} style={{ display: "grid", gap: 10 }}>
            <input
              type="password"
              value={pw1}
              onChange={(e) => setPw1(e.target.value)}
              placeholder="New password"
              autoComplete="new-password"
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(0,0,0,0.18)",
                color: "var(--text)",
              }}
            />
            <input
              type="password"
              value={pw2}
              onChange={(e) => setPw2(e.target.value)}
              placeholder="Confirm new password"
              autoComplete="new-password"
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(0,0,0,0.18)",
                color: "var(--text)",
              }}
            />
            <button
              type="submit"
              disabled={busy}
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid rgba(0,0,0,0.10)",
                background: "var(--accent)",
                color: "#111",
                fontWeight: 900,
              }}
            >
              {busy ? "Updating…" : "Update password"}
            </button>
            {msg && <div style={{ opacity: 0.9 }}>{msg}</div>}
          </form>
        )}
      </div>
    </div>
  );
}
