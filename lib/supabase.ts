import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Placeholders let the site build even before the keys are added.
export const isConfigured = Boolean(url && key);

// Browser client. The login session is stored in secure cookies (not just
// localStorage), is refreshed automatically, and survives closing the browser.
export const supabase = createBrowserClient(
  url || "https://placeholder.supabase.co",
  key || "placeholder-anon-key"
);
