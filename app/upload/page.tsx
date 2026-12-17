"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import RoleGuard from "@/components/RoleGuard";
import MfaSetup from "@/components/MfaSetup";
import ShareButton from "@/components/ShareButton";
import FolderPicker from "@/components/FolderPicker";
import SubjectInput from "@/components/SubjectInput";
import { useSubjects } from "@/lib/useSubjects";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { compressImage, isSafeHttpsUrl } from "@/lib/image";
import type { LectureNote, Notice } from "@/lib/types";
import { DISCIPLINES, MAX_PDF_MB, disciplineLabel, folderLabel, formatDate, isTop, safeFileName, type FolderValue } from "@/lib/constants";

type Msg = { ok: boolean; text: string } | null;

// If the one-time database upgrade for folders has not been run yet, say so clearly.
function dbError(message: string) {
  return /category/i.test(message)
    ? "The folders feature needs a one-time database update. Ask the admin to run supabase/upgrade-folders.sql."
    : message;
}

function Feedback({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p className={`rounded-md p-3 text-sm ${msg.ok ? "bg-brand-tint text-brand-dark" : "bg-red-50 text-red-700"}`}>
      {msg.text}
    </p>
  );
}

function UploadTools() {
  const { user, profile } = useAuth();
  const top = isTop(profile?.role);
  const anyDisc = top || profile?.role === "teacher";
  const ownDisc = profile?.discipline ?? "dpharm";

  // ---- Quick post (notice, optional photo, optional highlight)
  const [nTitle, setNTitle] = useState("");
  const [nBody, setNBody] = useState("");
  const [nDisc, setNDisc] = useState(top ? "all" : anyDisc ? "bpharm" : ownDisc);
  const [nPinned, setNPinned] = useState(false);
  const [nPhoto, setNPhoto] = useState<File | null>(null);
  const [nPreview, setNPreview] = useState("");
  const [nKey, setNKey] = useState(0);
  const [nBusy, setNBusy] = useState(false);
  const [nMsg, setNMsg] = useState<Msg>(null);
  const [posted, setPosted] = useState<{ title: string; body: string } | null>(null);

  // ---- Study material (PDF or video link)
  const [kind, setKind] = useState<"pdf" | "video">("pdf");
  const [lFolder, setLFolder] = useState<FolderValue>("notes");
  const [lTitle, setLTitle] = useState("");
  const [lSubject, setLSubject] = useState("");
  const [lDisc, setLDisc] = useState(ownDisc);
  const [lFile, setLFile] = useState<File | null>(null);
  const [lUrl, setLUrl] = useState("");
  const [lKey, setLKey] = useState(0);
  const [lBusy, setLBusy] = useState(false);
  const [lMsg, setLMsg] = useState<Msg>(null);
  const [lDone, setLDone] = useState<{ folder: FolderValue; subject: string } | null>(null);
  const [subjectsKey, setSubjectsKey] = useState(0);

  // ---- Uploads list (Sub-admin: own only. Admin / Vice Admin: everything)
  const [notices, setNotices] = useState<Notice[]>([]);
  const [notes, setNotes] = useState<LectureNote[]>([]);
  const [listMsg, setListMsg] = useState<Msg>(null);

  useEffect(() => {
    if (!nPhoto) return setNPreview("");
    const url = URL.createObjectURL(nPhoto);
    setNPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [nPhoto]);

  const subjectOptions = useSubjects(anyDisc ? lDisc : ownDisc, subjectsKey);

  const loadList = useCallback(async () => {
    if (!user) return;
    let qa = supabase.from("notices").select("*");
    let qb = supabase.from("lecture_notes").select("*");
    if (!top) {
      qa = qa.eq("author_id", user.id);
      qb = qb.eq("uploader_id", user.id);
    }
    const [ra, rb] = await Promise.all([
      qa.order("created_at", { ascending: false }).limit(50),
      qb.order("created_at", { ascending: false }).limit(50),
    ]);
    setNotices((ra.data as Notice[]) ?? []);
    setNotes((rb.data as LectureNote[]) ?? []);
  }, [user, top]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  async function postNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !profile) return;
    setNBusy(true);
    setNMsg(null);
    setPosted(null);

    let imagePath: string | null = null;
    if (nPhoto) {
      const img = await compressImage(nPhoto);
      if (!img.type.startsWith("image/")) {
        setNBusy(false);
        return setNMsg({ ok: false, text: "Please choose a photo." });
      }
      imagePath = `${user.id}/${Date.now()}-${safeFileName(img.name)}`;
      const up = await supabase.storage.from("notice-images").upload(imagePath, img, {
        contentType: img.type,
        cacheControl: "31536000",
      });
      if (up.error) {
        setNBusy(false);
        return setNMsg({ ok: false, text: up.error.message });
      }
    }

    const { error } = await supabase.from("notices").insert({
      title: nTitle.trim(),
      body: nBody.trim(),
      discipline: anyDisc ? nDisc : ownDisc,
      author_id: user.id,
      author_name: profile.full_name,
      image_path: imagePath,
      pinned: nPinned,
    });
    setNBusy(false);
    if (error) {
      if (imagePath) await supabase.storage.from("notice-images").remove([imagePath]);
      return setNMsg({ ok: false, text: error.message });
    }
    setNMsg({ ok: true, text: "Posted! Students can see it now." });
    setPosted({ title: nTitle.trim(), body: nBody.trim() });
    setNTitle("");
    setNBody("");
    setNPinned(false);
    setNPhoto(null);
    setNKey((k) => k + 1);
    loadList();
  }

  async function addMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !profile) return;
    const discipline = anyDisc ? lDisc : ownDisc;
    setLDone(null);

    if (kind === "video") {
      if (!isSafeHttpsUrl(lUrl)) return setLMsg({ ok: false, text: "Paste a full link starting with https://" });
      setLBusy(true);
      setLMsg(null);
      const ins = await supabase.from("lecture_notes").insert({
        title: lTitle.trim(),
        subject: lSubject.trim(),
        discipline,
        category: lFolder,
        kind: "video",
        video_url: lUrl.trim(),
        uploader_id: user.id,
        uploader_name: profile.full_name,
      });
      setLBusy(false);
      if (ins.error) return setLMsg({ ok: false, text: dbError(ins.error.message) });
    } else {
      if (!lFile) return setLMsg({ ok: false, text: "Choose a PDF file first." });
      if (lFile.type !== "application/pdf") return setLMsg({ ok: false, text: "Only PDF files are allowed." });
      if (lFile.size > MAX_PDF_MB * 1024 * 1024) return setLMsg({ ok: false, text: `File is larger than ${MAX_PDF_MB} MB.` });
      setLBusy(true);
      setLMsg(null);
      const path = `${discipline}/${Date.now()}-${safeFileName(lFile.name)}`;
      const up = await supabase.storage.from("lecture-notes").upload(path, lFile, {
        contentType: "application/pdf",
        cacheControl: "31536000",
      });
      if (up.error) {
        setLBusy(false);
        return setLMsg({ ok: false, text: up.error.message });
      }
      const ins = await supabase.from("lecture_notes").insert({
        title: lTitle.trim(),
        subject: lSubject.trim(),
        discipline,
        category: lFolder,
        kind: "pdf",
        file_path: path,
        file_name: lFile.name,
        uploader_id: user.id,
        uploader_name: profile.full_name,
      });
      setLBusy(false);
      if (ins.error) {
        await supabase.storage.from("lecture-notes").remove([path]);
        return setLMsg({ ok: false, text: dbError(ins.error.message) });
      }
    }
    const where = `${folderLabel(lFolder)}${lSubject.trim() ? ` › ${lSubject.trim()}` : ""}`;
    setLMsg({ ok: true, text: `${kind === "video" ? "Video link added" : "PDF uploaded"} to ${where}.` });
    setLDone({ folder: lFolder, subject: lSubject.trim() });
    // Folder, subject and programme stay as they are: uploaders usually add
    // several files to the same place, one after another.
    setLTitle("");
    setLUrl("");
    setLFile(null);
    setLKey((k) => k + 1);
    setSubjectsKey((k) => k + 1);
    loadList();
  }

  async function togglePin(n: Notice) {
    setListMsg(null);
    const { data, error } = await supabase.from("notices").update({ pinned: !n.pinned }).eq("id", n.id).select();
    if (error || !data?.length) return setListMsg({ ok: false, text: error?.message ?? "You are not allowed to change this notice." });
    loadList();
  }

  async function deleteNotice(n: Notice) {
    if (!confirm("Delete this notice?")) return;
    setListMsg(null);
    const { data, error } = await supabase.from("notices").delete().eq("id", n.id).select();
    if (error || !data?.length) return setListMsg({ ok: false, text: error?.message ?? "You are not allowed to delete this notice." });
    if (n.image_path) await supabase.storage.from("notice-images").remove([n.image_path]);
    loadList();
  }

  async function deleteNote(n: LectureNote) {
    if (!confirm("Delete this study material?")) return;
    setListMsg(null);
    const { data, error } = await supabase.from("lecture_notes").delete().eq("id", n.id).select();
    if (error || !data?.length) return setListMsg({ ok: false, text: error?.message ?? "You are not allowed to delete this." });
    if (n.file_path) await supabase.storage.from("lecture-notes").remove([n.file_path]);
    loadList();
  }

  const discOptions = anyDisc ? DISCIPLINES : DISCIPLINES.filter((d) => d.value === ownDisc);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
      <MfaSetup />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ---------------- QUICK POST ---------------- */}
        <form onSubmit={postNotice} className="panel space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-brand-dark">Quick post</h2>
            <p className="text-sm text-ink/65">Write a notice, add a photo from your gallery if you like, and post.</p>
          </div>
          <div>
            <label className="label" htmlFor="nt">Heading</label>
            <input id="nt" required maxLength={120} className="input" value={nTitle} onChange={(e) => setNTitle(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="nb">Message (optional)</label>
            <textarea id="nb" rows={4} className="input" value={nBody} onChange={(e) => setNBody(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="np">Photo (optional)</label>
            <input key={nKey} id="np" type="file" accept="image/*" className="input" onChange={(e) => setNPhoto(e.target.files?.[0] ?? null)} />
            {nPreview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={nPreview} alt="Selected photo preview" className="mt-2 max-h-48 rounded-md border border-ink/10" />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="nd">For</label>
              {anyDisc ? (
                <select id="nd" className="input" value={nDisc} onChange={(e) => setNDisc(e.target.value)}>
                  <option value="all">All programmes</option>
                  {DISCIPLINES.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </select>
              ) : (
                <input id="nd" className="input" disabled value={disciplineLabel(ownDisc)} />
              )}
            </div>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" className="h-4 w-4" checked={nPinned} onChange={(e) => setNPinned(e.target.checked)} />
              Highlight (keep on top)
            </label>
          </div>
          <Feedback msg={nMsg} />
          {posted && <ShareButton title={posted.title} body={posted.body} />}
          <button className="btn-primary w-full sm:w-auto" disabled={nBusy}>{nBusy ? "Posting…" : "Post now"}</button>
        </form>

        {/* ---------------- STUDY MATERIAL ---------------- */}
        <form onSubmit={addMaterial} className="panel space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-brand-dark">Study material</h2>
            <p className="text-sm text-ink/65">Choose the folder first, then upload a PDF or paste a video link (YouTube, Google Drive).</p>
          </div>
          <FolderPicker value={lFolder} onChange={setLFolder} idPrefix="up" />
          <div className="flex gap-2" role="group" aria-label="Type of material">
            <button type="button" className={kind === "pdf" ? "btn-primary" : "btn-ghost"} onClick={() => setKind("pdf")}>PDF notes</button>
            <button type="button" className={kind === "video" ? "btn-primary" : "btn-ghost"} onClick={() => setKind("video")}>Video link</button>
          </div>
          <div>
            <label className="label" htmlFor="lt">Title</label>
            <input id="lt" required maxLength={120} className="input" value={lTitle} onChange={(e) => setLTitle(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="ld">Programme</label>
            <select id="ld" className="input" value={anyDisc ? lDisc : ownDisc} disabled={!anyDisc} onChange={(e) => setLDisc(e.target.value)}>
              {discOptions.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </div>
          <SubjectInput id="ls" required value={lSubject} onChange={setLSubject} suggestions={subjectOptions} />
          {kind === "pdf" ? (
            <div>
              <label className="label" htmlFor="pdf">PDF file (max {MAX_PDF_MB} MB)</label>
              <input key={lKey} id="pdf" type="file" accept="application/pdf" className="input" onChange={(e) => setLFile(e.target.files?.[0] ?? null)} />
            </div>
          ) : (
            <div>
              <label className="label" htmlFor="vu">Video link</label>
              <input id="vu" type="url" placeholder="https://youtu.be/..." className="input" value={lUrl} onChange={(e) => setLUrl(e.target.value)} />
              <p className="mt-1 text-xs text-ink/60">Tip: upload the video to YouTube as &quot;Unlisted&quot; and paste the link here. It plays fast for everyone.</p>
            </div>
          )}
          <Feedback msg={lMsg} />
          {lDone && lMsg?.ok && (
            <p className="text-sm">
              <Link className="font-medium text-brand underline" href={`/library?folder=${lDone.folder}${lDone.subject ? `&subject=${encodeURIComponent(lDone.subject)}` : ""}`}>
                Open this folder in the Library
              </Link>
            </p>
          )}
          <button className="btn-primary w-full sm:w-auto" disabled={lBusy}>{lBusy ? "Saving…" : kind === "pdf" ? "Upload PDF" : "Add video"}</button>
        </form>
      </div>

      {/* ---------------- LIST ---------------- */}
      <section>
        <h2 className="mb-1 text-xl font-semibold text-brand-dark">{top ? "All uploads" : "My uploads"}</h2>
        <p className="mb-3 text-sm text-ink/65">
          {top ? "As Admin / Vice Admin you can pin or delete anything." : "You can pin or delete the things you posted."}
        </p>
        <div className="mb-3"><Feedback msg={listMsg} /></div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="panel">
            <h3 className="mb-2 font-semibold">Notices</h3>
            {notices.length === 0 && <p className="text-sm text-ink/60">Nothing posted yet.</p>}
            <ul className="divide-y divide-ink/10">
              {notices.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    {n.pinned && <span className="mr-1 rounded bg-amber-soft px-1.5 py-0.5 text-xs font-medium">Highlighted</span>}
                    {n.title} <span className="text-xs text-ink/55">({formatDate(n.created_at)}{top && n.author_name ? ` · ${n.author_name}` : ""})</span>
                  </span>
                  <span className="flex gap-2">
                    <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => togglePin(n)}>{n.pinned ? "Unpin" : "Pin"}</button>
                    <button className="btn-danger" onClick={() => deleteNotice(n)}>Delete</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="panel">
            <h3 className="mb-2 font-semibold">Study material</h3>
            {notes.length === 0 && <p className="text-sm text-ink/60">Nothing uploaded yet.</p>}
            <ul className="divide-y divide-ink/10">
              {notes.map((n) => (
                <li key={n.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    <span className="mr-1 rounded bg-brand-tint px-1.5 py-0.5 text-xs font-medium">{n.kind === "video" ? "Video" : "PDF"}</span>
                    <span className="mr-1 rounded bg-amber-soft px-1.5 py-0.5 text-xs font-medium">{folderLabel(n.category)}</span>
                    {n.title} <span className="text-xs text-ink/55">({n.subject ? `${n.subject} · ` : ""}{disciplineLabel(n.discipline)}{top && n.uploader_name ? ` · ${n.uploader_name}` : ""})</span>
                  </span>
                  <button className="btn-danger" onClick={() => deleteNote(n)}>Delete</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function UploadPage() {
  return (
    <>
      <PageHeader title="Upload" subtitle="Post notices, photos, PDFs and videos. Choose a folder: Notes, Practical Notes or Syllabus." />
      <RoleGuard allow={["uploader", "teacher", "vice_admin", "admin"]}>
        <UploadTools />
      </RoleGuard>
    </>
  );
}
