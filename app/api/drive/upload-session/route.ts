import { NextResponse } from "next/server";
import { getSessionUser, canManageFiles } from "@/lib/drive-auth";
import { driveConfigured, startResumableUpload } from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB per file

export async function POST(req: Request) {
  const { user, role } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  if (!canManageFiles(role)) return NextResponse.json({ error: "Only Admin or Vice Admin can upload." }, { status: 403 });
  if (!driveConfigured()) return NextResponse.json({ error: "Google Drive is not set up yet." }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { name?: string; mimeType?: string; size?: number } | null;
  const name = String(body?.name ?? "").replace(/[\\/\0]/g, "_").slice(0, 200);
  const size = Number(body?.size);
  const mimeType = String(body?.mimeType || "application/octet-stream").slice(0, 100);
  if (!name || !Number.isFinite(size) || size <= 0 || size > MAX_BYTES) {
    return NextResponse.json({ error: "Invalid file (max 2 GB)." }, { status: 400 });
  }

  // Only accept the website's own address as the allowed uploader origin.
  const origin = new URL(req.url).origin;
  try {
    const uploadUrl = await startResumableUpload({ name, mimeType, size, origin });
    return NextResponse.json({ uploadUrl });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
