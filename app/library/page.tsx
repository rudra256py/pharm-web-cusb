"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "@/components/PageHeader";
import RoleGuard from "@/components/RoleGuard";
import FolderPicker from "@/components/FolderPicker";
import SubjectInput from "@/components/SubjectInput";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { useSubjects } from "@/lib/useSubjects";
import type { DriveFile, LectureNote } from "@/lib/types";
import {
  DISCIPLINES, FOLDERS, NO_SUBJECT, disciplineLabel, folderLabel, formatDate, isFolder, isTop,
  normFolder, subjectKey, type FolderValue,
} from "@/lib/constants";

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

// ---------------------------------------------------------------------------
// One list for everything in the Library: big files (Google Drive) and the PDFs /
// video links added from the Upload page.
// ---------------------------------------------------------------------------
type Item = {
  key: string;
  source: "drive" | "note";
  id: string;
  title: string;
  subject: string;
  discipline: string;
  folder: FolderValue;
  kind: "pdf" | "video" | "file";
  size: number | null;
  uploader: string;
  created_at: string;
  filePath: string | null;
  fileName: string | null;
  videoUrl: string | null;
};

const fromDrive = (f: DriveFile): Item => ({
  key: `d-${f.id}`, source: "drive", id: f.id, title: f.title, subject: f.subject ?? "",
  discipline: f.discipline, folder: normFolder(f.category), size: f.size_bytes,
  kind: f.mime_type === "application/pdf" ? "pdf" : "file",
  uploader: f.uploader_name, created_at: f.created_at, filePath: null, fileName: f.file_name, videoUrl: null,
});

const fromNote = (n: LectureNote): Item => ({
  key: `n-${n.id}`, source: "note", id: n.id, title: n.title, subject: n.subject ?? "",
  discipline: n.discipline, folder: normFolder(n.category), size: null, kind: n.kind,
  uploader: n.uploader_name, created_at: n.created_at, filePath: n.file_path, fileName: n.file_name, videoUrl: n.video_url,
});

function Uploader({ onDone, defaultFolder }: { onDone: () => void; defaultFolder: FolderValue | null }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [disc, setDisc] = useState("all");
  const [folder, setFolder] = useState<FolderValue>(defaultFolder ?? "notes");
  const [pct, setPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [subjectsKey, setSubjectsKey] = useState(0);
  const suggestions = useSubjects(disc === "all" ? "dpharm" : disc, subjectsKey);

  // Opening a folder pre-selects it in the upload form.
  useEffect(() => { if (defaultFolder) setFolder(defaultFolder); }, [defaultFolder]);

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
        body: JSON.stringify({ fileId: driveId, title: title.trim(), subject: subject.trim(), discipline: disc, category: folder }),
      });
      const cj = await c.json();
      if (!c.ok) throw new Error(/category/i.test(cj.error ?? "")
        ? "The folders feature needs a one-time database update. Run supabase/upgrade-folders.sql."
        : cj.error ?? "Could not save the file details.");
      setMsg({ ok: true, text: `Uploaded to ${folderLabel(folder)}${subject.trim() ? ` › ${subject.trim()}` : ""} and published.` });
      setTitle(""); // folder + subject stay, so several files can go to the same place
      setSubjectsKey((k) => k + 1);
      if (fileRef.current) fileRef.current.value = "";
      onDone();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  }

  return (
    <details className="panel group">
      <summary className="cursor-pointer text-lg font-semibold text-brand-dark">
        Upload a big file (stored in Google Drive)
      </summary>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <FolderPicker value={folder} onChange={setFolder} idPrefix="lib" />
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
        <SubjectInput id="ds" value={subject} onChange={setSubject} suggestions={suggestions} />
        {busy && (
          <div aria-live="polite">
            <div className="h-2 overflow-hidden rounded bg-ink/10"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
            <p className="mt-1 text-xs text-ink/60">Uploading… {pct}%. Keep this page open.</p>
          </div>
        )}
        {msg && <p className={`rounded-md p-3 text-sm ${msg.ok ? "bg-brand-tint text-brand-dark" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
        <button className="btn-primary" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
      </form>
    </details>
  );
}

function Library() {
  const { profile } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const canManage = isTop(profile?.role);

  const folderParam = params.get("folder");
  const folder: FolderValue | null = isFolder(folderParam) ? folderParam : null;
  const subjectParam = params.get("subject");

  const [items, setItems] = useState<Item[] | null>(null);
  const [query, setQuery] = useState("");
  const [disc, setDisc] = useState("all");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    // The database only returns files this user is allowed to see.
    const [a, b] = await Promise.all([
      supabase.from("drive_files").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("lecture_notes").select("*").order("created_at", { ascending: false }).limit(500),
    ]);
    const err = a.error?.message ?? b.error?.message;
    setError(err ?? "");
    const all = [
      ...((a.data as DriveFile[]) ?? []).map(fromDrive),
      ...((b.data as LectureNote[]) ?? []).map(fromNote),
    ].sort((x, y) => y.created_at.localeCompare(x.created_at));
    setItems(all);
  }, []);
  useEffect(() => { load(); }, [load]);

  function go(f: FolderValue | null, subject?: string | null) {
    const p = new URLSearchParams();
    if (f) p.set("folder", f);
    if (f && subject) p.set("subject", subject);
    router.push(p.toString() ? `/library?${p}` : "/library");
  }

  async function removeItem(it: Item) {
    if (!confirm(`Delete "${it.title}"${it.source === "drive" ? " from the website and from Google Drive" : ""}?`)) return;
    setError("");
    if (it.source === "drive") {
      const r = await fetch(`/api/drive/files/${it.id}`, { method: "DELETE" });
      if (!r.ok) return setError((await r.json().catch(() => ({}))).error ?? "Could not delete.");
    } else {
      const { data, error } = await supabase.from("lecture_notes").delete().eq("id", it.id).select();
      if (error || !data?.length) return setError(error?.message ?? "You are not allowed to delete this.");
      if (it.filePath) await supabase.storage.from("lecture-notes").remove([it.filePath]);
    }
    load();
  }

  // PDFs / video links added from the Upload page.
  async function openNote(it: Item, download: boolean) {
    setError("");
    if (it.kind === "video") {
      if (it.videoUrl?.startsWith("https://")) window.open(it.videoUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (!it.filePath) return;
    const { data, error } = await supabase.storage
      .from("lecture-notes")
      .createSignedUrl(it.filePath, 120, download ? { download: it.fileName ?? true } : undefined);
    if (error || !data) return setError(error?.message ?? "Could not create the download link.");
    window.open(data.signedUrl, "_blank", "noopener");
  }

  const q = query.trim().toLowerCase();
  const byProgramme = useMemo(
    () => (items ?? []).filter((i) => disc === "all" || i.discipline === disc || i.discipline === "all"),
    [items, disc],
  );
  const inFolder = useMemo(() => (folder ? byProgramme.filter((i) => i.folder === folder) : byProgramme), [byProgramme, folder]);

  // Sub-folders = subjects inside the chosen folder (same spelling/case = one sub-folder).
  const subjects = useMemo(() => {
    const m = new Map<string, { key: string; label: string; count: number }>();
    for (const i of inFolder) {
      const key = subjectKey(i.subject) || "general";
      const cur = m.get(key);
      if (cur) {
        cur.count++;
        // Prefer a properly capitalised spelling for the sub-folder name.
        const l = i.subject.trim();
        if (l && cur.label === cur.label.toLowerCase() && l !== l.toLowerCase()) cur.label = l;
      } else m.set(key, { key, label: i.subject.trim() || NO_SUBJECT, count: 1 });
    }
    return Array.from(m.values()).sort((x, y) =>
      x.key === "general" ? 1 : y.key === "general" ? -1 : x.label.localeCompare(y.label));
  }, [inFolder]);

  const activeSubject = subjectParam ? (subjectKey(subjectParam) || "general") : null;
  const activeSubjectInfo = subjects.find((s) => s.key === activeSubject);

  const shown = inFolder.filter((i) => {
    if (activeSubject && (subjectKey(i.subject) || "general") !== activeSubject) return false;
    if (!q) return true;
    return [i.title, i.subject, i.fileName, i.uploader].some((v) => v?.toLowerCase().includes(q));
  });

  const showFolderCards = !folder && !q;
  const grouped = folder && !activeSubject && !q
    ? subjects.map((s) => ({ ...s, rows: shown.filter((i) => (subjectKey(i.subject) || "general") === s.key) }))
    : null;

  const renderItem = (it: Item) => {
    const kindLabel = it.kind === "video" ? "Video" : it.kind === "pdf" ? "PDF" : "File";
    return (
      <article key={it.key} className="panel flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-brand-dark">{it.title}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink/70">
            <span className="rounded bg-brand-tint px-1.5 py-0.5 text-xs font-medium">{kindLabel}</span>
            {!folder && <span className="rounded bg-amber-soft px-1.5 py-0.5 text-xs font-medium">{folderLabel(it.folder)}</span>}
            <span>{[it.subject, disciplineLabel(it.discipline), sizeLabel(it.size)].filter(Boolean).join(" · ")}</span>
          </p>
          <p className="text-xs text-ink/55">{formatDate(it.created_at)}{canManage && it.uploader ? ` · ${it.uploader}` : ""}</p>
        </div>
        <div className="flex gap-2">
          {it.source === "drive" ? (
            <>
              <a className="btn-primary" href={`/api/drive/files/${it.id}`} target="_blank" rel="noopener noreferrer">Open</a>
              <a className="btn-ghost" href={`/api/drive/files/${it.id}?download=1`}>Download</a>
            </>
          ) : it.kind === "video" ? (
            <button className="btn-primary" onClick={() => openNote(it, false)}>Watch video</button>
          ) : (
            <>
              <button className="btn-primary" onClick={() => openNote(it, false)}>Open</button>
              <button className="btn-ghost" onClick={() => openNote(it, true)}>Download</button>
            </>
          )}
          {canManage && <button className="btn-danger" onClick={() => removeItem(it)}>Delete</button>}
        </div>
      </article>
    );
  }

  const count = (f: FolderValue) => byProgramme.filter((i) => i.folder === f).length;
  const subjectCount = (f: FolderValue) =>
    new Set(byProgramme.filter((i) => i.folder === f).map((i) => subjectKey(i.subject) || "general")).size;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      {canManage && <Uploader onDone={load} defaultFolder={folder} />}

      <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
        <div>
          <label className="label" htmlFor="lq">{folder ? `Search in ${folderLabel(folder)}` : "Search all folders"}</label>
          <input id="lq" className="input" placeholder="Title or subject" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {canManage && (
          <div>
            <label className="label" htmlFor="lp">Programme</label>
            <select id="lp" className="input" value={disc} onChange={(e) => setDisc(e.target.value)}>
              <option value="all">All programmes</option>
              {DISCIPLINES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Folder tabs + breadcrumb */}
      <nav aria-label="Library folders" className="flex flex-wrap items-center gap-2">
        <button className={!folder ? "btn-primary" : "btn-ghost"} onClick={() => go(null)}>All folders</button>
        {FOLDERS.map((f) => (
          <button key={f.value} className={folder === f.value ? "btn-primary" : "btn-ghost"} onClick={() => go(f.value)}>
            {f.label}{items ? ` (${count(f.value)})` : ""}
          </button>
        ))}
      </nav>

      {folder && (
        <p className="text-sm text-ink/70">
          <Link href="/library" className="text-brand underline">Library</Link>
          {" › "}
          {activeSubjectInfo ? (
            <>
              <Link href={`/library?folder=${folder}`} className="text-brand underline">{folderLabel(folder)}</Link>
              {" › "}<strong>{activeSubjectInfo.label}</strong>
            </>
          ) : <strong>{folderLabel(folder)}</strong>}
        </p>
      )}

      {/* Subject sub-folders */}
      {folder && subjects.length > 0 && (
        <div role="group" aria-label="Subjects" className="flex flex-wrap gap-2">
          <button className={!activeSubject ? "btn-primary !py-1.5 !text-xs" : "btn-ghost !py-1.5 !text-xs"} onClick={() => go(folder)}>
            All subjects ({inFolder.length})
          </button>
          {subjects.map((s) => (
            <button
              key={s.key}
              className={activeSubject === s.key ? "btn-primary !py-1.5 !text-xs" : "btn-ghost !py-1.5 !text-xs"}
              onClick={() => go(folder, s.label)}
            >
              {s.label} ({s.count})
            </button>
          ))}
        </div>
      )}

      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {items === null && <p className="text-sm text-ink/60">Loading files…</p>}

      {/* Level 1: the folders */}
      {items && showFolderCards && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FOLDERS.map((f) => (
            <button key={f.value} onClick={() => go(f.value)} className="panel flex flex-col items-start justify-start text-left transition hover:border-brand">
              <h2 className="text-lg font-semibold text-brand-dark">{f.label}</h2>
              <p className="mt-1 text-sm text-ink/70">{f.desc}</p>
              <p className="mt-3 text-xs font-medium text-ink/60">
                {count(f.value)} {count(f.value) === 1 ? "file" : "files"} · {subjectCount(f.value)} {subjectCount(f.value) === 1 ? "subject" : "subjects"}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Level 2/3: files */}
      {items && !showFolderCards && shown.length === 0 && !error && (
        <p className="panel text-sm text-ink/70">
          {q ? "No files match your search." : folder ? `Nothing in ${folderLabel(folder)} yet.` : "No files yet."}
        </p>
      )}

      {items && !showFolderCards && grouped && (
        <div className="space-y-6">
          {grouped.filter((g) => g.rows.length > 0).map((g) => (
            <section key={g.key} aria-labelledby={`sub-${g.key}`}>
              <h2 id={`sub-${g.key}`} className="mb-2 flex items-baseline justify-between text-xl font-semibold text-brand-dark">
                <button className="text-left hover:underline" onClick={() => go(folder, g.label)}>{g.label}</button>
                <span className="text-xs font-normal text-ink/55">{g.rows.length} {g.rows.length === 1 ? "file" : "files"}</span>
              </h2>
              <div className="space-y-3">{g.rows.map(renderItem)}</div>
            </section>
          ))}
        </div>
      )}

      {items && !showFolderCards && !grouped && (
        <div className="space-y-3">{shown.map(renderItem)}</div>
      )}
    </div>
  );
}

export default function LibraryPage() {
  return (
    <>
      <PageHeader title="Library" subtitle="Notes, Practical Notes and Syllabus, organised in folders and by subject." />
      <RoleGuard>
        <Suspense fallback={<p className="py-16 text-center text-sm text-ink/60">Loading…</p>}>
          <Library />
        </Suspense>
      </RoleGuard>
    </>
  );
}
