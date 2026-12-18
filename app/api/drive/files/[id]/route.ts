import { NextResponse } from "next/server";
import { getSessionUser, canManageFiles } from "@/lib/drive-auth";
import { deleteFile, driveConfigured, isInlineSafe, openFile } from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const UUID = /^[0-9a-f-]{36}$/i;

// GET /api/drive/files/<row id>[?download=1]
// The browser never sees a Drive link or any Google credential: this route
// checks the login + programme rule, then streams the bytes from Drive.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  if (!UUID.test(params.id)) return new NextResponse("Not found", { status: 404 });
  const { sb, user } = await getSessionUser();
  // Library files are public: no login needed to read. Row-level security still decides what is visible.
  if (!driveConfigured()) return new NextResponse("Google Drive is not set up.", { status: 503 });

  // Row-level security decides: no row back = this user may not open it.
  const { data: row } = await sb.from("drive_files").select("*").eq("id", params.id).maybeSingle();
  if (!row) return new NextResponse("Not found", { status: 404 });

  const upstream = await openFile(row.drive_file_id, req.headers.get("range"));
  if (!upstream.ok && upstream.status !== 206) return new NextResponse("File unavailable.", { status: 502 });

  const wantDownload = new URL(req.url).searchParams.get("download") === "1";
  const inline = !wantDownload && isInlineSafe(row.mime_type);
  const safeName = String(row.file_name).replace(/[^\w.\- ]/g, "_");

  const headers = new Headers({
    "Content-Type": inline ? row.mime_type : "application/octet-stream",
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(row.file_name)}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
  });
  for (const h of ["content-length", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { sb, user, role } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  if (!canManageFiles(role)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const { data: row } = await sb.from("drive_files").select("drive_file_id").eq("id", params.id).maybeSingle();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data, error } = await sb.from("drive_files").delete().eq("id", params.id).select();
  if (error || !data?.length) return NextResponse.json({ error: error?.message ?? "Not allowed." }, { status: 403 });
  await deleteFile(row.drive_file_id);
  return NextResponse.json({ ok: true });
}
