import { NextResponse } from "next/server";
import { getSessionUser, canManageFiles } from "@/lib/drive-auth";
import { deleteFile, folderId, getMeta } from "@/lib/drive";
import { DISCIPLINES, isFolder } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Called after the browser finished uploading. Confirms the file really is in
// OUR folder, then saves its details so students can see it.
export async function POST(req: Request) {
  const { sb, user, role, profile } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  if (!canManageFiles(role)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const b = (await req.json().catch(() => null)) as {
    fileId?: string; title?: string; subject?: string; discipline?: string; category?: string;
  } | null;
  const title = String(b?.title ?? "").trim().slice(0, 150);
  const subject = String(b?.subject ?? "").trim().slice(0, 100);
  const discipline = String(b?.discipline ?? "");
  const category = String(b?.category ?? "notes");
  if (!isFolder(category)) return NextResponse.json({ error: "Unknown folder." }, { status: 400 });
  const validDisc = discipline === "all" || DISCIPLINES.some((d) => d.value === discipline);
  if (!b?.fileId || !title || !validDisc) return NextResponse.json({ error: "Missing details." }, { status: 400 });

  const meta = await getMeta(b.fileId);
  if (!meta || !meta.parents?.includes(folderId())) {
    return NextResponse.json({ error: "File not found in the library folder." }, { status: 400 });
  }

  const { data, error } = await sb
    .from("drive_files")
    .insert({
      title, subject, discipline, category,
      drive_file_id: meta.id,
      file_name: meta.name,
      mime_type: meta.mimeType,
      size_bytes: meta.size ? Number(meta.size) : null,
      uploader_id: user.id,
      uploader_name: profile?.full_name ?? "",
    })
    .select()
    .single();
  if (error) {
    await deleteFile(meta.id); // do not leave an orphan in Drive
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ file: data });
}
