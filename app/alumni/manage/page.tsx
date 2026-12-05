"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import RoleGuard from "@/components/RoleGuard";
import { supabase } from "@/lib/supabase";
import { DISCIPLINES } from "@/lib/constants";
import type { AlumniProfile } from "@/lib/types";

const EMPTY = { full_name: "", batch: "", discipline: "", job_title: "", organization: "", city: "", bio: "", linkedin: "" };

function Manager() {
  const [list, setList] = useState<AlumniProfile[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("alumni").select("*").order("batch", { ascending: false }).limit(300);
    setList((data as AlumniProfile[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function startEdit(a: AlumniProfile) {
    setEditingId(a.id);
    setForm({
      full_name: a.full_name,
      batch: a.batch,
      discipline: a.discipline ?? "",
      job_title: a.job_title ?? "",
      organization: a.organization ?? "",
      city: a.city ?? "",
      bio: a.bio ?? "",
      linkedin: a.linkedin ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (form.linkedin.trim() && !form.linkedin.trim().startsWith("https://")) {
      return setMsg({ ok: false, text: "LinkedIn link must start with https://" });
    }
    setBusy(true);
    const row = {
      full_name: form.full_name.trim(),
      batch: form.batch.trim(),
      discipline: form.discipline || null,
      job_title: form.job_title.trim() || null,
      organization: form.organization.trim() || null,
      city: form.city.trim() || null,
      bio: form.bio.trim() || null,
      linkedin: form.linkedin.trim() || null,
    };
    const res = editingId
      ? await supabase.from("alumni").update(row).eq("id", editingId).select()
      : await supabase.from("alumni").insert({ ...row, user_id: null }).select();
    setBusy(false);
    if (res.error || !res.data?.length) return setMsg({ ok: false, text: res.error?.message ?? "Only the Admin can do this." });
    setMsg({ ok: true, text: editingId ? "Alumni profile updated." : "Alumni profile added." });
    reset();
    load();
  }

  async function remove(a: AlumniProfile) {
    if (!confirm(`Remove ${a.full_name}?`)) return;
    setMsg(null);
    const { data, error } = await supabase.from("alumni").delete().eq("id", a.id).select();
    if (error || !data?.length) return setMsg({ ok: false, text: error?.message ?? "Only the Admin can do this." });
    if (editingId === a.id) reset();
    load();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
      <form onSubmit={save} className="panel space-y-4">
        <h2 className="text-lg font-semibold text-brand-dark">{editingId ? "Edit alumni profile" : "Add an alumni profile"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="a1">Full name</label>
            <input id="a1" required maxLength={100} className="input" value={form.full_name} onChange={set("full_name")} />
          </div>
          <div>
            <label className="label" htmlFor="a2">Batch (e.g. 2019-2023)</label>
            <input id="a2" required maxLength={20} className="input" value={form.batch} onChange={set("batch")} />
          </div>
          <div>
            <label className="label" htmlFor="a3">Programme</label>
            <select id="a3" className="input" value={form.discipline} onChange={set("discipline")}>
              <option value="">Not specified</option>
              {DISCIPLINES.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="a4">Current role</label>
            <input id="a4" maxLength={100} className="input" value={form.job_title} onChange={set("job_title")} />
          </div>
          <div>
            <label className="label" htmlFor="a5">Organization</label>
            <input id="a5" maxLength={100} className="input" value={form.organization} onChange={set("organization")} />
          </div>
          <div>
            <label className="label" htmlFor="a6">City</label>
            <input id="a6" maxLength={60} className="input" value={form.city} onChange={set("city")} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="a7">Short bio</label>
          <textarea id="a7" rows={3} maxLength={600} className="input" value={form.bio} onChange={set("bio")} />
        </div>
        <div>
          <label className="label" htmlFor="a8">LinkedIn link (optional)</label>
          <input id="a8" type="url" placeholder="https://www.linkedin.com/in/..." className="input" value={form.linkedin} onChange={set("linkedin")} />
        </div>
        {msg && <p className={`rounded-md p-3 text-sm ${msg.ok ? "bg-brand-tint text-brand-dark" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
        <div className="flex gap-2">
          <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Add alumni"}</button>
          {editingId && <button type="button" className="btn-ghost" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div className="panel">
        <h2 className="mb-2 text-lg font-semibold text-brand-dark">All alumni ({list.length})</h2>
        {list.length === 0 && <p className="text-sm text-ink/60">No alumni added yet.</p>}
        <ul className="divide-y divide-ink/10">
          {list.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>
                <strong>{a.full_name}</strong> <span className="text-ink/60">· Batch {a.batch}{a.organization ? ` · ${a.organization}` : ""}</span>
              </span>
              <span className="flex gap-2">
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => startEdit(a)}>Edit</button>
                <button className="btn-danger" onClick={() => remove(a)}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function AlumniManagePage() {
  return (
    <>
      <PageHeader title="Manage alumni" subtitle="Only the Admin can add, edit or delete alumni profiles." />
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <Link href="/alumni" className="text-sm font-medium text-brand underline">← Back to Alumni Registry</Link>
      </div>
      <RoleGuard allow={["admin"]}>
        <Manager />
      </RoleGuard>
    </>
  );
}
