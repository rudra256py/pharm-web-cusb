import PageHeader from "@/components/PageHeader";
import { site } from "@/data/site";

export const metadata = { title: `Terms of Service | ${site.name}` };

const CONTACT = "pharmweb0@gmail.com";

export default function TermsPage() {
  return (
    <>
      <PageHeader title="Terms of Service" subtitle="Last updated: 6 December 2026" />
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 text-sm leading-relaxed text-ink/80">
        <p>
          By using this website of the {site.name}, {site.university}, you agree to these terms.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>The site is for the department&apos;s students, alumni, faculty and staff. Give correct details when you sign up and keep your password private.</li>
          <li>Study material, videos and files are for your own learning. Do not copy, resell or share them outside the department without permission.</li>
          <li>Do not try to break into accounts, bypass security, or upload harmful, unlawful or copyrighted material you have no right to share.</li>
          <li>The department may remove content or suspend accounts that break these terms.</li>
          <li>The site is provided as is. We try to keep it available and accurate but cannot guarantee it will always be error-free or uninterrupted.</li>
          <li>Our handling of your information is described in the <a className="text-brand underline" href="/privacy">Privacy Policy</a>.</li>
          <li>We may update these terms and will change the date above when we do.</li>
        </ul>
        <p>
          Questions: <a className="text-brand underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
      </div>
    </>
  );
}
