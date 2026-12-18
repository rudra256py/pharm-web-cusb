"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { SUBJECT_SUGGESTIONS, subjectKey } from "@/lib/constants";

// Subjects already used on the site (the database only returns what this user may
// see) + the built-in suggestions for the chosen programme. Used for the Subject box.
export function useSubjects(discipline: string, refreshKey = 0) {
  const [used, setUsed] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    Promise.all([
      supabase.from("lecture_notes").select("subject").limit(1000),
      supabase.from("drive_files").select("subject").limit(1000),
    ]).then(([a, b]) => {
      if (!live) return;
      const all = [...(a.data ?? []), ...(b.data ?? [])].map((r) => String(r.subject ?? "").trim()).filter(Boolean);
      setUsed(all);
    });
    return () => { live = false; };
  }, [refreshKey]);

  return useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of [...(SUBJECT_SUGGESTIONS[discipline] ?? []), ...used]) {
      const k = subjectKey(s);
      if (k && !seen.has(k)) seen.set(k, s.trim());
    }
    return Array.from(seen.values()).sort((x, y) => x.localeCompare(y));
  }, [discipline, used]);
}
