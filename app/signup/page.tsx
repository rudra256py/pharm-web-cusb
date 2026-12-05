"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import PageHeader from "@/components/PageHeader";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";
import { supabase, isConfigured } from "@/lib/supabase";
import { DISCIPLINES } from "@/lib/constants";

const ENROLLMENT_RE = /^[A-Za-z0-9/_-]{3,30}$/;

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [enrollment, setEnrollment] = useState("");
  const [discipline, setDiscipline] = useState("dpharm");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function fail(text: string) {
    setMsg({ ok: false, text });
    turnstileRef.current?.reset();
    setBusy(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const enr = enrollment.trim().toUpperCase();
    if (!ENROLLMENT_RE.test(enr)) {
      return setMsg({ ok: false, text: "Enrollment number can have letters, numbers, / _ - only (3 to 30 characters)." });
    }
    if (!token) return setMsg({ ok: false, text: "Please complete the security check first." });
    setBusy(true);

    const taken = await supabase.rpc("enrollment_taken", { p_enrollment: enr });
    if (taken.data === true) {
      return fail("This enrollment number is already registered. Try logging in, or contact the department if it is yours.");
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        captchaToken: token,
        data: { full_name: fullName.trim(), enrollment_number: enr, discipline },
      },
    });

    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes("already registered") || m.includes("already been registered")) {
        return fail("This email is already registered. Please log in instead.");
      }
      if (m.includes("database error")) {
        return fail("This enrollment number or email is already registered. Try logging in.");
      }
      if (m.includes("captcha")) return fail("Security check failed. Please try again.");
      if (m.includes("password")) return fail("Please choose a stronger password (at least 8 characters).");
      return fail(error.message);
    }
    // With email confirmation on, an existing email comes back with no identities.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return fail("This email is already registered. Please log in instead.");
    }
    if (data.session) {
      router.replace("/dashboard");
      router.refresh();
      return;
    }
    setBusy(false);
    setMsg({ ok: true, text: "Account created. Open the confirmation link we emailed you, then log in." });
  }

  return (
    <>
      <PageHeader title="Create your account" subtitle="For students of the department." />
      <div className="px-4 py-8">
        <form onSubmit={submit} className="panel mx-auto max-w-md space-y-4">
          {!isConfigured && (
            <p className="rounded-md bg-amber-soft p-3 text-sm">Supabase keys are not set yet. Add them in Vercel, then redeploy.</p>
          )}
          <div>
            <label className="label" htmlFor="fn">Full name</label>
            <input id="fn" required maxLength={100} autoComplete="name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="en">Enrollment number</label>
              <input id="en" required maxLength={30} className="input uppercase" value={enrollment} onChange={(e) => setEnrollment(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pr">Programme</label>
              <select id="pr" className="input" value={discipline} onChange={(e) => setDiscipline(e.target.value)}>
                {DISCIPLINES.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="em">Email</label>
            <input id="em" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="pw">Password</label>
            <input id="pw" type="password" required minLength={8} autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="mt-1 text-xs text-ink/60">At least 8 characters.</p>
          </div>
          <Turnstile ref={turnstileRef} onToken={setToken} />
          {msg && (
            <p className={`rounded-md p-3 text-sm ${msg.ok ? "bg-brand-tint text-brand-dark" : "bg-red-50 text-red-700"}`}>{msg.text}</p>
          )}
          <button className="btn-primary w-full" disabled={busy || !token}>{busy ? "Please wait…" : "Create account"}</button>
          <p className="text-center text-sm text-ink/70">
            Already have an account? <Link href="/login" className="font-medium text-brand underline">Log in</Link>
          </p>
        </form>
      </div>
    </>
  );
}
