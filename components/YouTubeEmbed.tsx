"use client";

import { useState } from "react";
import { extractYouTubeId } from "@/lib/youtube";

// Shows a light thumbnail first and loads the real player only when tapped,
// so a page with many videos still opens instantly.
export default function YouTubeEmbed({ url, title }: { url: string; title: string }) {
  const [play, setPlay] = useState(false);
  const id = extractYouTubeId(url);

  if (!id) {
    return <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">This video link is not valid.</p>;
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md bg-ink">
      {play ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlay(true)}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 h-full w-full"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100"
          />
          <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-xl text-brand-dark shadow">
            ▶
          </span>
        </button>
      )}
    </div>
  );
}
