"use client";

import { site } from "@/data/site";

// Opens the phone's share sheet (WhatsApp, Telegram...) or WhatsApp web on a computer.
export function shareNotice(title: string, body: string) {
  const link = `${window.location.origin}/notices`;
  const short = body.length > 280 ? body.slice(0, 280) + "…" : body;
  const text = `*${title}*\n${short ? short + "\n" : ""}\n${site.name}\n${link}`;
  if (navigator.share) {
    navigator.share({ title, text }).catch(() => {});
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }
}

export default function ShareButton({ title, body }: { title: string; body: string }) {
  return (
    <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => shareNotice(title, body)}>
      Share on WhatsApp
    </button>
  );
}
