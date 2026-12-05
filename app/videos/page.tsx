"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import RoleGuard from "@/components/RoleGuard";
import YouTubeEmbed from "@/components/YouTubeEmbed";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { extractYouTubeId } from "@/lib/youtube";
import { formatDate, isTop } from "@/lib/constants";
import type { Video } from "@/lib/types";

function VideoManager({ onSaved, editing, onCancel }: { onSaved: () => void; editing: Video | null; onCancel: () => void }) {
  const [title, setTitle] = useState(editing?.title ?? "");
  const [url, setUrl] = useState(editing?.youtube_url ?? "");
  const [desc, setDesc] = useState(editing?.description ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setTitle(editing?.title ?? "");
    setUrl(editing?.youtube_url ?? "");
    setDesc(editing?.description ?? "");
  }, [editing]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!extractYouTubeId(url)) return setMsg({ ok: false, text: "That is not a valid YouTube link." });
    setBusy(true);
    const row = { title: title.trim(), youtube_url: url.trim(), description: desc.trim() };
    const res = editing
      ? await supabase.from("videos").update(row).eq("id", editing.id).select()
      : await supabase.from("videos").insert(row).select();
    setBusy(false);
    if (res.error || !res.data?.length) return setMsg({ ok: false, text: res.error?.message ?? "Not allowed." });
    setMsg({ ok: true, text: editing ? "Video updated." : "Video added." });
    if (!editing) {
      setTitle("");
      setUrl("");
      setDesc("");
    }
    onSaved();
  }

  return (
    <form onSubmit={save} className="panel space-y-4">
      <h2 className="text-lg font-semibold text-brand-dark">{editing ? "Edit video" : "Add a video"}</h2>
      <div>
        <label className="label" htmlFor="vt">Title</label>
        <input id="vt" required maxLength={150} className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="vu">YouTube link (Unlisted)</label>
        <input id="vu" type="url" required placeholder="https://youtu.be/..." className="input" value={url} onChange={(e) => setUrl(e.target.value)} />
        <p className="mt-1 text-xs text-ink/60">Upload to YouTube as &quot;Unlisted&quot;, then paste the link. Nothing is stored on this website, so it stays fast.</p>
      </div>
      <div>
        <label className="label" htmlFor="vd">Description (optional)</label>
        <textarea id="vd" rows={3} maxLength={1000} className="input" value={desc} onChange={(e) => setDesc(e.target.value)} />
      </div>
      {msg && <p className={`rounded-md p-3 text-sm ${msg.ok ? "bg-brand-tint text-brand-dark" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add video"}</button>
        {editing && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function VideoList() {
  const { profile } = useAuth();
  const canManage = isTop(profile?.role);
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [editing, setEditing] = useState<Video | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.from("videos").select("*").order("created_at", { ascending: false }).limit(60);
    setVideos((data as Video[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(v: Video) {
    if (!confirm("Delete this video?")) return;
    setError("");
    const { data, error } = await supabase.from("videos").delete().eq("id", v.id).select();
    if (error || !data?.length) return setError(error?.message ?? "You are not allowed to delete this.");
    load();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
      {canManage && (
        <VideoManager editing={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {videos === null && <p className="text-sm text-ink/60">Loading videos…</p>}
      {videos && videos.length === 0 && <p className="panel text-sm text-ink/70">No videos yet.</p>}
      <div className="grid gap-6 md:grid-cols-2">
        {videos?.map((v) => (
          <article key={v.id} className="panel space-y-3">
            <YouTubeEmbed url={v.youtube_url} title={v.title} />
            <div>
              <h3 className="font-semibold text-brand-dark">{v.title}</h3>
              <p className="text-xs text-ink/55">{formatDate(v.created_at)}</p>
              {v.description && <p className="mt-1 whitespace-pre-line text-sm text-ink/75">{v.description}</p>}
            </div>
            {canManage && (
              <div className="flex gap-2">
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setEditing(v)}>Edit</button>
                <button className="btn-danger" onClick={() => remove(v)}>Delete</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

export default function VideosPage() {
  return (
    <>
      <PageHeader title="Videos" subtitle="Recorded lectures and demonstrations from the department." />
      <RoleGuard>
        <VideoList />
      </RoleGuard>
    </>
  );
}
