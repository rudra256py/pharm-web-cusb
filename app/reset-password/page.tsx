"use client";

import { useRef, useState } from "react";
import PageHeader from "@/components/PageHeader";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

// One page for both steps: ask for a reset email, then (after clicking the email
// link, which signs the person in) choose a new password. Logged-in users can
// use it to change their password.
export default function ResetPasswordPage() {
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState("");
  const ref = useRef<TurnstileHandle>(null);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`, captchaToken: token,
    });
    ref.current?.reset();
    setMsg(error ? "Could not send the email. Please try again." : "If this email has an account, a reset link is on its way. Open it in this same browser.");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setMsg("Use at least 8 characters.");
    const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.data?.nextLevel === "aal2" && aal.data.currentLevel !== "aal2") {
      const factor = (await supabase.auth.mfa.listFactors()).data?.totp[0];
      const v = factor && (await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code }));
      if (!v || v.error) return setMsg("Enter the 6-digit code from your authenticator app.");
    }
    const { error } = await supabase.auth.updateUser({ password });
    setMsg(error ? error.message : "Password changed. You can keep using the site.");
  }

  return (
    <>
      <PageHeader title="Reset password" subtitle="Forgot it, or want a new one." />
      {loading ? <p className="py-8 text-center text-sm">Loading…</p> : user ? (
        <form onSubmit={save} className="panel mx-auto max-w-md space-y-4">
          <label className="block text-sm">New password
            <input className="input mt-1" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="block text-sm">Authenticator code (staff with two-step login only)
            <input className="input mt-1" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
          <button className="btn-primary w-full">Save new password</button>
          {msg && <p className="text-sm" role="status">{msg}</p>}
        </form>
      ) : (
        <form onSubmit={sendLink} className="panel mx-auto max-w-md space-y-4">
          <label className="block text-sm">Your account email
            <input className="input mt-1" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <Turnstile ref={ref} onToken={setToken} />
          <button className="btn-primary w-full" disabled={!token}>Send reset link</button>
          {msg && <p className="text-sm" role="status">{msg}</p>}
        </form>
      )}
    </>
  );
}
