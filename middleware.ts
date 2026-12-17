import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Pages that need a logged-in user.
const PROTECTED = ["/dashboard", "/lecture-notes", "/upload", "/admin", "/alumni", "/videos", "/library"];
// Pages a logged-in user has no reason to see.
const AUTH_PAGES = ["/login", "/signup"];

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list: { name: string; value: string; options: CookieOptions }[]) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Verifies the session with Supabase and refreshes the cookies if needed.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  const redirectTo = (target: string, search = "") => {
    const dest = request.nextUrl.clone();
    dest.pathname = target;
    dest.search = search;
    const res = NextResponse.redirect(dest);
    // Keep any refreshed session cookies on the redirect.
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!user && isProtected) {
    return redirectTo("/login", `?next=${encodeURIComponent(path)}`);
  }
  if (user && AUTH_PAGES.includes(path)) {
    return redirectTo("/dashboard");
  }
  return response;
}

// Only run on the pages above, so public pages stay as fast as before.
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/lecture-notes/:path*",
    "/classroom/:path*",
    "/upload/:path*",
    "/admin/:path*",
    "/alumni/:path*",
    "/videos/:path*",
    "/library/:path*",
    "/login",
    "/signup",
  ],
};
