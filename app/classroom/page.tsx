"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import RoleGuard from "@/components/RoleGuard";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { DISCIPLINES, disciplineLabel, formatDate, isTop } from "@/lib/constants";

type Assignment = { id: string; discipline: string; subject: string | null; title: string; details: string | null; due_date: string | null; author_name: string | null; created_by: string };
type Pending = { id: string; full_name: string; email: string; enrollment_number: string | null; discipline: string };

function Content() {
  const { user, profile } = useAuth();
  const canPost = profile?.role === "teacher" || isTop(profile?.role);
  const [items, setItems] = useState<Assignment[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [f, setF] = useState({ discipline: "bpharm", subject: "", title: "", details: "", due: "" });
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const a = await supabase.from("assignments").select("*").order("due_date", { ascending: true, nullsFirst: false });
    setItems((a.data as Assignment[]) ?? []);
    if (canPost) setPending(((await supabase.rpc("pending_students")).data as Pending[]) ?? []);
  }, [canPost]);
  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("assignments").insert({
      discipline: f.discipline, subject: f.subject || null, title: f.title, details: f.details || null,
      due_date: f.due || null, author_name: profile?.full_name, created_by: user!.id,
    });
    setMsg(error ? error.message : "Assignment posted.");
    if (!error) { setF({ ...f, title: "", details: "", due: "" }); load(); }
  }
  async function remove(id: string) {
    if (!confirm("Delete this assignment?")) return;
    await supabase.from("assignments").delete().eq("id", id);
    load();
  }
  async function approve(id: string) {
    await supabase.rpc("approve_student", { student: id });
    load();
  }

  return (
    <div className="space-y-10">
      {canPost && (
        <section>
          <h2 className="mb-2 text-xl font-semibold text-brand-dark">Waiting for approval ({pending.length})</h2>
          {pending.length === 0 ? (
            <p className="text-sm text-ink/60">No new sign-ups to check. Match each name with the class list before approving.</p>
          ) : (
            <ul className="divide-y divide-ink/10 rounded-lg border border-ink/10">
              {pending.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                  <span><b>{p.full_name}</b> · {p.enrollment_number ?? "no enrollment no."} · {disciplineLabel(p.discipline)}<br /><span className="text-ink/60">{p.email}</span></span>
                  <button className="btn-primary !py-1" onClick={() => approve(p.id)}>Approve</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {canPost && (
        <form onSubmit={add} className="panel space-y-3">
          <h2 className="text-xl font-semibold text-brand-dark">Post an assignment</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select className="input" value={f.discipline} onChange={(e) => setF({ ...f, discipline: e.target.value })}>
              {DISCIPLINES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
            <input className="input" placeholder="Subject" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
            <input className="input" type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} aria-label="Due date" />
          </div>
          <input className="input" required placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <textarea className="input" rows={3} placeholder="Instructions" value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} />
          <button className="btn-primary">Post assignment</button>
          {msg && <p className="text-sm" role="status">{msg}</p>}
        </form>
      )}

      <section>
        <h2 className="mb-2 text-xl font-semibold text-brand-dark">Assignments</h2>
        {items.length === 0 && <p className="text-sm text-ink/60">No assignments yet.</p>}
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="panel">
              <div className="flex flex-wrap justify-between gap-2">
                <b>{a.title}</b>
                <span className="text-sm text-ink/70">{a.due_date ? `Due ${formatDate(a.due_date)}` : "No deadline"}</span>
              </div>
              <p className="text-xs text-ink/60">{[a.subject, disciplineLabel(a.discipline), a.author_name].filter(Boolean).join(" · ")}</p>
              {a.details && <p className="mt-2 whitespace-pre-line text-sm">{a.details}</p>}
              {(a.created_by === user?.id || isTop(profile?.role)) && <button className="mt-2 text-xs text-red-700 underline" onClick={() => remove(a.id)}>Delete</button>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function ClassroomPage() {
  return (
    <>
      <PageHeader title="Classroom" subtitle="Assignments and deadlines for your programme." />
      <RoleGuard><Content /></RoleGuard>
    </>
  );
}
