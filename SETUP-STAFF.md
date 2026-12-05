[SETUP-STAFF.md](https://github.com/user-attachments/files/35905887/SETUP-STAFF.md)
# Staff setup checklist (do in this order)

## A. One-time setup (about 10 minutes)
- [ ] Supabase → SQL Editor → run `supabase/upgrade-staff.sql` (once; safe to run again).
- [ ] Upload this updated project to GitHub (replace the files). Vercel redeploys by itself.
- [ ] Supabase → Authentication → Providers → Email: keep "Confirm email" ON.
- [ ] Supabase → Authentication → Attack Protection: turn ON CAPTCHA (Cloudflare Turnstile is free). Stops password-guessing bots.
- [ ] Supabase → Authentication → Policies/Password: set minimum password length to 10.
- [ ] Supabase → Authentication → MFA: make sure "TOTP" is enabled.

## B. Create your staff team
- [ ] Admin: log in at `/staff-login` → Upload page → "Secure your account" → link Google Authenticator.
- [ ] Each Vice Admin / Sub-admin: opens the website → Login → "Create an account" (normal sign-up).
- [ ] Admin: Admin page → search their email → set Role (Vice Admin / Sub-admin) + Programme → Save.
- [ ] Each staff member logs in at `/staff-login` and links their authenticator app (2 minutes).

## C. After everyone has linked the authenticator app
- [ ] Open `supabase/upgrade-staff.sql`, go to the very bottom, remove the `/*` and `*/` lines, and run only that block.
      From then on the DATABASE itself refuses staff actions without the 6-digit code.

## D. Daily use for uploaders (phone)
1. Open the website → footer → Staff login (add to home screen for one-tap access).
2. Upload page → Quick post: heading, optional text, tap Photo → pick from gallery → tick "Highlight" if important → Post now.
3. Tap "Share on WhatsApp" under the success message to forward it to your class group.
4. Videos: upload to YouTube as *Unlisted*, then Study material → Video link → paste → Add video.
5. PDFs: Study material → PDF notes → choose file (max 25 MB).
