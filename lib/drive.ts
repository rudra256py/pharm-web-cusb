// SERVER-ONLY helpers for Google Drive. Never import this from a "use client" file.
// The four GOOGLE_* secrets live only in Vercel environment variables.

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/drive/v3";

export function driveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN
  );
}

const FOLDER_NAME = "Pharm Website Files";
let folderCache: string | null = null;

// The "drive.file" permission only lets this website use folders IT created
// (a folder you made by hand in Drive is invisible to it). So the website finds
// or creates its own private folder the first time it is needed.
export async function folderId(): Promise<string> {
  if (folderCache) return folderCache;
  const auth = { Authorization: `Bearer ${await accessToken()}` };
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${FOLDER_NAME}' and trashed=false`
  );
  const found = await fetch(`${API}/files?q=${q}&fields=files(id)&pageSize=1&supportsAllDrives=true`, {
    headers: auth,
    cache: "no-store",
  });
  if (found.ok) {
    const j = (await found.json()) as { files?: { id: string }[] };
    if (j.files?.[0]) return (folderCache = j.files[0].id);
  } else {
    throw new Error(await driveError(found, "Could not look up the Drive folder"));
  }
  const made = await fetch(`${API}/files?fields=id&supportsAllDrives=true`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" }),
    cache: "no-store",
  });
  if (!made.ok) throw new Error(await driveError(made, "Could not create the Drive folder"));
  return (folderCache = ((await made.json()) as { id: string }).id);
}

// Short, safe description of a Google error (status + reason, never secrets).
async function driveError(res: Response, what: string): Promise<string> {
  const j = (await res.json().catch(() => ({}))) as { error?: { message?: string; status?: string } };
  const detail = j.error?.message ? ` ${j.error.message}` : "";
  return `${what} (Google said ${res.status}${j.error?.status ? " " + j.error.status : ""}).${detail}`;
}

let cached: { token: string; exp: number } | null = null;

// Short-lived access token, obtained from the long-lived refresh token.
export async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    // Only Google's short reason code is shown (never any secret value).
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    const reason = j.error ? ` Reason: ${j.error}.` : "";
    throw new Error(`Google sign-in failed. Check the GOOGLE_* settings.${reason}`);
  }
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

export type DriveMeta = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
};

export async function getMeta(fileId: string): Promise<DriveMeta | null> {
  const res = await fetch(
    `${API}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,parents&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${await accessToken()}` }, cache: "no-store" }
  );
  if (!res.ok) return null;
  return (await res.json()) as DriveMeta;
}

// Starts a resumable upload and returns the one-time upload address.
// The browser sends the file straight to Google with it, so big files never
// pass through this website's server (and never hit Vercel size limits).
export async function startResumableUpload(opts: {
  name: string;
  mimeType: string;
  size: number;
  origin: string;
}): Promise<string> {
  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await accessToken()}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": opts.mimeType,
        "X-Upload-Content-Length": String(opts.size),
        // Lets the browser (and only this website) send the file bytes.
        Origin: opts.origin,
      },
      body: JSON.stringify({ name: opts.name, mimeType: opts.mimeType, parents: [await folderId()] }),
      cache: "no-store",
    }
  );
  const loc = res.headers.get("location");
  if (!res.ok || !loc) throw new Error(await driveError(res, "Google Drive refused to start the upload"));
  return loc;
}

export async function deleteFile(fileId: string): Promise<void> {
  await fetch(`${API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${await accessToken()}` },
    cache: "no-store",
  });
}

// Streams the file from Drive (supports Range so PDFs/videos seek properly).
export async function openFile(fileId: string, range: string | null): Promise<Response> {
  return fetch(`${API}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`, {
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      ...(range ? { Range: range } : {}),
    },
    cache: "no-store",
  });
}

// Only these types may open inside the browser. Everything else is forced to
// download, so an uploaded .html file can never run on this website.
export function isInlineSafe(mime: string): boolean {
  return mime === "application/pdf" || /^image\/(png|jpe?g|gif|webp)$/.test(mime) || /^video\/(mp4|webm)$/.test(mime);
}
