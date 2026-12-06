import Link from "next/link";
import { site } from "@/data/site";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-ink/10 bg-brand-dark text-white/85">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-2">
        <div>
          <p className="font-serif text-lg font-semibold text-white">{site.name}</p>
          <p className="text-sm">{site.university}</p>
        </div>
        <div className="text-sm sm:text-right">
          <p>{site.address}</p>
          <p>{site.email}</p>
          <p>{site.phone}</p>
          <p className="mt-2 text-xs">
            <Link href="/privacy" className="text-white/70 underline hover:text-white">Privacy Policy</Link>
            {" · "}
            <Link href="/terms" className="text-white/70 underline hover:text-white">Terms</Link>
          </p>
          <Link href="/staff-login" className="mt-1 inline-block text-xs text-white/60 underline hover:text-white">
            Staff login
          </Link>
        </div>
      </div>
    </footer>
  );
}
