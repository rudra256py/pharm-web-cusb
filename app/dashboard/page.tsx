"use client";

import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import RoleGuard from "@/components/RoleGuard";
import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS, disciplineLabel, isStaff, isTop } from "@/lib/constants";

function Cards() {
  const { profile, user } = useAuth();
  const cards = [
    { href: "/notices", title: "Notices", text: "Latest announcements and highlights." },
    { href: "/library", title: "Study material", text: "PDF notes and video links for your programme." },
    { href: "/library", title: "Library", text: "Notes, Practical Notes and Syllabus, in folders by subject." },
    { href: "/videos", title: "Videos", text: "Recorded lectures from the department." },
    { href: "/alumni", title: "Alumni", text: "Graduates of the department." },
  ];
  if (profile && isStaff(profile.role)) cards.push({ href: "/upload", title: "Upload", text: "Post notices, PDFs and videos into the right folder." });
  if (profile && isTop(profile.role)) cards.push({ href: "/admin", title: "Admin", text: "Manage staff and the gallery." });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="panel">
        <h2 className="text-xl font-semibold text-brand-dark">Welcome, {profile?.full_name || user?.email}</h2>
        <p className="mt-1 text-sm text-ink/70">
          {profile ? ROLE_LABELS[profile.role] : ""}
          {profile?.discipline ? ` · ${disciplineLabel(profile.discipline)}` : ""}
          {user?.email ? ` · ${user.email}` : ""}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="panel block transition hover:border-brand">
            <h3 className="font-semibold text-brand-dark">{c.title}</h3>
            <p className="mt-1 text-sm text-ink/70">{c.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Everything for your studies in one place." />
      <RoleGuard>
        <Cards />
      </RoleGuard>
    </>
  );
}
