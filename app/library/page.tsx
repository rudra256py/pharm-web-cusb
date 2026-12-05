"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PageHeader from "@/components/PageHeader";
import RoleGuard from "@/components/RoleGuard";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import type { DriveFile } from "@/lib/types";
import { DISCIPLINES, disciplineLabel, formatDate, isTop } from "@/lib/constants";

const CHUNK = 8 * 1024 * 1024; // must be a multiple of 256 KB

function sizeLabel(n: number | null) {
  if (!n) return "";
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

// Sends one piece of the file straight to Google (no website server in between).
function putChunk(url: string, blob: Blob, start: number, total: number, onProgress: (loaded: number) => void) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Range", `bytes ${start}-${start + blob.size - 1}/${total}`);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(blob);
  });
}

function Uploader({ onDone }: { onDone: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [disc, setDisc] = useState("all");
  const [pct, setPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const file = fileRef.current?.files?.[0];
    if (!file) return setMsg({ ok: false, text: "Choose a file first." });
    setBusy(true);
    setPct(0);
    try {
      const s = await fetch("/api/drive/upload-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, mimeType: file.type || "application/octet-stream", size: file.size }),
      });
      const sj = await s.json();
      if (!s.ok) throw new Error(sj.error ?? "Could not start the upload.");

      let offset = 0;
      let driveId = "";
      while (offset < file.size) {
        const end = Math.min(offset + CHUNK, file.size);
        const blob = file.slice(offset, end);
        let res: { status: number; body: string } | null = null;
        for (let attempt = 0; attempt < 4 && !res; attempt++) {
          try {
            res = await putChunk(sj.uploadUrl, blob, offset, file.size, (l) => setPct(Math.round(((offset + l) / file.size) * 100)));
            if (![200, 201, 308].includes(res.status)) throw new Error(`Drive answered ${res.status}`);
          } catch (err) {
            res = null;
            if (attempt === 3) throw err;
            await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
          }
        }
        if (res && (res.status === 200 || res.status === 201)) driveId = JSON.parse(res.body).id;
        offset = end;
      }
      if (!driveId) throw new Error("Upload did not finish.");

      const c = await fetch("/api/drive/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: driveId, title: title.trim(), subject: subject.trim(), discipline: disc }),
      });
      const cj = await c.json();
      if (!c.ok) throw new Error(cj.error ?? "Could not save the file details.");
      setMsg({ ok: true, text: "Uploaded to Google Drive and published." });
      setTitle(""); setSubject("");
      if (fileRef.current) fileRef.current.value = "";
      onDone();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="panel space-y-4">
      <h2 className="text-lg font-semibold text-brand-dark">Upload a big file (stored in Google Drive)</h2>
      <div>
        <label className="label" htmlFor="df">File (PDF, video, zip… up to 2 GB)</label>
        <input id="df" ref={fileRef} type="file" required className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="dt">Title</label>
          <input id="dt" required maxLength={150} className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="dd">Who can see it</label>
          <select id="dd" className="input" value={disc} onChange={(e) => setDisc(e.target.value)}>
            <option value="all">All programmes</option>
            {DISCIPLINES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="ds">Subject (optional)</label>
        <input id="ds" maxLength={100} className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      {busy && (
        <div aria-live="polite">
          <div className="h-2 overflow-hidden rounded bg-ink/10"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1 text-xs text-ink/60">Uploading… {pct}%. Keep this page open.</p>
        </div>
      )}
      {msg && <p className={`rounded-md p-3 text-sm ${msg.ok ? "bg-brand-tint text-brand-dark" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
    </form>
  );
}

function Library() {
  const { profile } = useAuth();
  const canManage = isTop(profile?.role);
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    // The database only returns files this user is allowed to see.
    const { data, error } = await supabase.from("drive_files").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) setError(error.message);
    setFiles((data as DriveFile[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function remove(f: DriveFile) {
    if (!confirm(`Delete "${f.title}" from the website and from Google Drive?`)) return;
    setError("");
    const r = await fetch(`/api/drive/files/${f.id}`, { method: "DELETE" });
    if (!r.ok) return setError((await r.json().catch(() => ({}))).error ?? "Could not delete.");
    load();
  }

  const q = query.trim().toLowerCase();
  const shown = (files ?? []).filter((f) => !q || [f.title, f.subject, f.file_name].some((v) => v?.toLowerCase().includes(q)));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      {canManage && <Uploader onDone={load} />}
      <div className="max-w-sm">
        <label className="label" htmlFor="lq">Search files</label>
        <input id="lq" className="input" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {files === null && <p className="text-sm text-ink/60">Loading files…</p>}
      {files && shown.length === 0 && !error && <p className="panel text-sm text-ink/70">No files yet.</p>}
      <div className="space-y-3">
        {shown.map((f) => (
          <article key={f.id} className="panel flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-brand-dark">{f.title}</h2>
              <p className="text-sm text-ink/70">
                {[f.subject, disciplineLabel(f.discipline), sizeLabel(f.size_bytes)].filter(Boolean).join(" · ")}
              </p>
              <p className="text-xs text-ink/55">{formatDate(f.created_at)}</p>
            </div>
            <div className="flex gap-2">
              <a className="btn-primary" href={`/api/drive/files/${f.id}`} target="_blank" rel="noopener noreferrer">Open</a>
              <a className="btn-ghost" href={`/api/drive/files/${f.id}?download=1`}>Download</a>
              {canManage && <button className="btn-danger" onClick={() => remove(f)}>Delete</button>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export default function LibraryPage() {
  return (
    <>
      <PageHeader title="Library" subtitle="Large PDFs and files shared by the department." />
      <RoleGuard>
        <Library />
      </RoleGuard>
    </>
  );
}
