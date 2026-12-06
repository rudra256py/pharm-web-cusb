import PageHeader from "@/components/PageHeader";
import { site } from "@/data/site";

export const metadata = { title: `Privacy Policy | ${site.name}` };

const CONTACT = "pharmweb0@gmail.com";

export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Privacy Policy" subtitle="Last updated: 6 December 2026" />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 text-sm leading-relaxed text-ink/80">
        <p>
          This website belongs to the {site.name}, {site.university}. It is used by the department&apos;s
          students, alumni, faculty and staff. This page explains what information we collect and how we use it.
        </p>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">Information we collect</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>When you sign up: your full name, email address, enrollment number, programme and password.
              The password is stored securely by our login provider (Supabase) and we cannot read it.</li>
            <li>Content you or department staff add: notices, lecture notes, videos, gallery photos,
              alumni profiles and files in the Library.</li>
            <li>Basic technical data (such as IP address and browser type) that our hosting and login providers
              process to keep the site secure and working.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">How we use it</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>To create your account and let you log in.</li>
            <li>To show you study material for your programme and department announcements.</li>
            <li>To let department staff manage the site and its content.</li>
            <li>To protect the site from misuse.</li>
          </ul>
          <p className="mt-2">We do not sell your information and we do not use it for advertising.</p>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">Who can see your information</h2>
          <p>
            Your email and enrollment number are visible only to you and to department Admin staff.
            Your enrollment number is not shown to other students. Alumni profiles are added by the department
            Admin and are visible to logged-in members of the website.
          </p>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">Google Drive files</h2>
          <p>
            Large files in the Library are stored in a private Google Drive folder owned by the department
            Admin. The website uses Google&apos;s Drive permission &quot;drive.file&quot;, which lets it access only the files it
            uploaded itself, nothing else in that Google account. Students never receive Drive links or Google
            credentials. Files are shown only to logged-in members allowed to see them. Use of information received
            from Google APIs follows the{" "}
            <a className="text-brand underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
              Google API Services User Data Policy
            </a>
            , including its Limited Use requirements.
          </p>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">Service providers</h2>
          <p>
            The site uses Vercel (hosting), Supabase (accounts and database), Cloudflare Turnstile (spam protection
            on login and sign-up) and Google Drive (file storage). These providers process data on our behalf under
            their own privacy terms.
          </p>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">Cookies</h2>
          <p>We use only the cookies needed to keep you logged in and the security check working. We do not use advertising or tracking cookies.</p>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">Your choices</h2>
          <p>
            You can ask us to correct or delete your account and data at any time by emailing{" "}
            <a className="text-brand underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>. We keep data only for as long
            as your account or the department needs it.
          </p>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold text-brand-dark">Changes and contact</h2>
          <p>
            We may update this policy and will change the date above when we do. Questions:{" "}
            <a className="text-brand underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </section>
      </div>
    </>
  );
}
