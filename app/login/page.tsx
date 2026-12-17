"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import PageHeader from "@/components/PageHeader";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";
import { supabase, isConfigured } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function fail(text: string) {
    setMsg(text);
    turnstileRef.current?.reset(); // a captcha token works only once
    setBusy(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!token) return setMsg("Please complete the security check first.");
    setBusy(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: { captchaToken: token },
    });
    if (error) {
      if (/not confirmed/i.test(error.message)) {
        return fail("Please confirm your email first. Check your inbox for the confirmation link.");
      }
      return fail("Invalid credentials. Please check your details and try again.");
    }

    // Only ever follow a link that stays on this website.
    const next = new URLSearchParams(window.location.search).get("next");
    const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    router.replace(dest);
    router.refresh();
  }

  return (
    <>
      <PageHeader title="Student login" subtitle="Log in with your email and password." />
      <div className="px-4 py-8">
        <form onSubmit={submit} className="panel mx-auto max-w-md space-y-4">
          {!isConfigured && (
            <p className="rounded-md bg-amber-soft p-3 text-sm">Supabase keys are not set yet. Add them in Vercel, then redeploy.</p>
          )}
          <div>
            <label className="label" htmlFor="id">Email</label>
            <input id="id" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="pw">Password</label>
            <input id="pw" type="password" required autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Turnstile ref={turnstileRef} onToken={setToken} />
          {msg && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
          <a href="/reset-password" className="block text-sm text-brand underline">Forgot password?</a>
          <button className="btn-primary w-full" disabled={busy || !token}>{busy ? "Please wait…" : "Log in"}</button>
          <p className="text-center text-sm text-ink/70">
            New here? <Link href="/signup" className="font-medium text-brand underline">Create an account</Link>
          </p>
          <p className="text-center text-xs text-ink/55">
            Department staff: <Link href="/staff-login" className="underline">Staff login</Link>
          </p>
        </form>
      </div>
    </>
  );
}
