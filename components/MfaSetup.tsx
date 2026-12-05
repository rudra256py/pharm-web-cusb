"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// Shown to staff who have not yet linked an authenticator app (Google Authenticator,
// Microsoft Authenticator, Authy...). Once linked, every staff login asks for a 6-digit code,
// so a stolen password alone is not enough.
export default function MfaSetup() {
  const [needed, setNeeded] = useState(false);
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => {
      setNeeded(!data || data.totp.length === 0);
    });
  }, []);

  async function start() {
    setMsg("");
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    if (error || !data) return setMsg(error?.message ?? "Could not start setup.");
    setFactorId(data.id);
    setQr(data.totp.qr_code);
    setSecret(data.totp.secret);
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    if (error) return setMsg(error.message);
    setDone(true);
    setNeeded(false);
  }

  if (done) {
    return (
      <p className="rounded-md bg-brand-tint p-3 text-sm text-brand-dark">
        Two-step login is on. From now on you will be asked for a 6-digit code when you log in.
      </p>
    );
  }
  if (!needed) return null;

  return (
    <div className="panel border-l-4 border-l-amber">
      <h2 className="text-lg font-semibold text-brand-dark">Secure your account (2 minutes)</h2>
      <p className="mt-1 text-sm text-ink/75">
        Link an authenticator app on your phone. Then even if someone learns your password, they cannot
        log in as staff.
      </p>
      {!qr ? (
        <button className="btn-primary mt-3" onClick={start}>Set up now</button>
      ) : (
        <form onSubmit={confirm} className="mt-4 space-y-3">
          <p className="text-sm">
            1. Open Google Authenticator (or any authenticator app) and scan this code.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code for authenticator app" className="h-40 w-40 rounded border border-ink/10 bg-white p-2" />
          <p className="text-xs text-ink/60">Cannot scan? Type this key in the app: <code className="break-all">{secret}</code></p>
          <label className="label" htmlFor="mfa-code">2. Type the 6-digit code shown in the app</label>
          <input id="mfa-code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} className="input max-w-[10rem]" value={code} onChange={(e) => setCode(e.target.value)} />
          <div><button className="btn-primary">Turn on</button></div>
        </form>
      )}
      {msg && <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
    </div>
  );
}
