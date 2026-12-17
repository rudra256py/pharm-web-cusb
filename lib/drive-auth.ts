import { createServerSupabase } from "@/lib/supabase-server";
import { isTop } from "@/lib/constants";

// Reads the logged-in user from the secure session cookie (not from anything
// the browser claims). Returns the supabase client so the database rules (RLS)
// keep applying to every query made on the user's behalf.
export async function getSessionUser() {
  const sb = await createServerSupabase();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { sb, user: null, role: null as string | null, profile: null };
  const { data: profile } = await sb
    .from("profiles")
    .select("role, full_name")
    .eq("id", data.user.id)
    .maybeSingle();
  return { sb, user: data.user, role: (profile?.role as string) ?? null, profile };
}

export function canManageFiles(role: string | null): boolean {
  return isTop(role);
}
