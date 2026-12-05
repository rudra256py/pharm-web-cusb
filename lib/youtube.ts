// Pulls the 11-character video ID out of the usual YouTube links
// (watch?v=, youtu.be/, /embed/, /shorts/, /live/). Returns null for anything else,
// so only real YouTube videos can ever be embedded.
export function extractYouTubeId(input: string): string | null {
  try {
    const u = new URL(input.trim());
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^(www|m)\./, "");
    let id: string | null = null;
    if (host === "youtu.be") {
      id = u.pathname.slice(1).split("/")[0];
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") {
        id = u.searchParams.get("v");
      } else {
        const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/?]+)/);
        if (m) id = m[2];
      }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
