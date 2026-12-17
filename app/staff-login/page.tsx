"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";
import PageHeader from "@/components/PageHeader";
import { supabase, isConfigured } from "@/lib/supabase";
import { isStaff, isTop } from "@/lib/constants";

// Login for Admin, Vice Admin and Sub-admins only. There is no sign-up here:
// staff accounts are created by the Admin on the Admin page.
export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [factorId, setFactorId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [token, setToken] = useState("");
  const ref = useRef<TurnstileHandle>(null);

  async function finish() {
    const { data: u } = await supabase.auth.getUser();
    const id = u.user?.id;
    const { data: p } = id
      ? await supabase.from("profiles").select("role").eq("id", id).maybeSingle()
      : { data: null };
    if (!p || !isStaff(p.role)) {
      await supabase.auth.signOut();
      setMsg("This login is only for the department Admin, Vice Admin and Sub-admins. Students please use the normal Login.");
      return;
    }
    router.push(isTop(p.role) ? "/admin" : "/upload");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: token } });
    ref.current?.reset();
    if (error) {
      setBusy(false);
      return setMsg("Wrong email or password.");
    }
    const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.data?.nextLevel === "aal2" && aal.data.currentLevel !== "aal2") {
      const f = await supabase.auth.mfa.listFactors();
      const factor = f.data?.totp[0];
      setBusy(false);
      if (!factor) return setMsg("Two-step login is not set up correctly. Ask the Admin.");
      setFactorId(factor.id);
      return;
    }
    await finish();
    setBusy(false);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    if (error) {
      setBusy(false);
      return setMsg("That code is not correct. Try the newest code in your app.");
    }
    await finish();
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Staff login" subtitle="For the department Admin, Vice Admin and Sub-admins." />
      <div className="px-4 py-8">
        {!factorId ? (
          <form onSubmit={submit} className="panel mx-auto max-w-md space-y-4">
            {!isConfigured && (
              <p className="rounded-md bg-amber-soft p-3 text-sm">Supabase keys are not set yet.</p>
            )}
            <div>
              <label className="label" htmlFor="se">Email</label>
              <input id="se" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="sp">Password</label>
              <input id="sp" type="password" required autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {msg && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
            <Turnstile ref={ref} onToken={setToken} />
            <a href="/reset-password" className="block text-sm text-brand underline">Forgot password?</a>
            <button className="btn-primary w-full" disabled={busy || !token}>{busy ? "Please wait…" : "Log in"}</button>
          </form>
        ) : (
          <form onSubmit={verify} className="panel mx-auto max-w-md space-y-4">
            <h2 className="text-lg font-semibold text-brand-dark">Enter your 6-digit code</h2>
            <p className="text-sm text-ink/70">Open your authenticator app and type the code shown for this website.</p>
            <input aria-label="6-digit code" autoFocus required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} className="input max-w-[10rem]" value={code} onChange={(e) => setCode(e.target.value)} />
            {msg && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Checking…" : "Verify and continue"}</button>
          </form>
        )}
      </div>
    </>
  );
}
