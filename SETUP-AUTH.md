# Auth upgrade checklist: enrollment login, CAPTCHA, two Admins, videos, alumni

## 1. Install the new packages
Replace `package.json` with the new one, then on your computer run `npm install` (Vercel does it by itself on deploy).
New packages: `@supabase/ssr`, `@marsidev/react-turnstile`.

## 2. Database (Supabase -> SQL Editor)
Run `supabase/upgrade-auth.sql` once (after `schema.sql` and `upgrade-staff.sql`).

## 3. Two Admins (backup, so you can never be locked out)
1. Both people create accounts on `/signup`.
2. In the SQL file, at the bottom, remove the `--` before the `update` lines, put the two real emails, and run that part.
3. Check with: `select email, role from public.profiles where role = 'admin';`
From now on the database refuses to demote or delete the LAST Admin.

## 4. Cloudflare Turnstile (free CAPTCHA). ORDER MATTERS
1. dash.cloudflare.com -> Turnstile -> Add widget. Hostnames: your Vercel domain (and `localhost` for testing). Mode: Managed. Copy the **Site Key** and the **Secret Key**.
2. The Site Key is already inside `components/Turnstile.tsx`, so no Vercel variable is needed for it.
3. Open `/login`. Check that the small "Verify you are human" box appears. Log in once to test.
4. ONLY NOW: Supabase -> Authentication -> Attack Protection -> Enable CAPTCHA protection -> Provider: Cloudflare Turnstile -> paste the **Secret Key** -> Save.
5. Test `/signup`, `/login` and `/staff-login` once each.
Never put the Secret Key in Vercel or in the code.
If you ever get locked out: Supabase -> Attack Protection -> switch CAPTCHA off, log in, fix, switch on again.

## 5. Supabase URL settings
Authentication -> URL Configuration: set **Site URL** to your website address (so the email confirmation link opens your site, not localhost).

## 6. Local testing (optional)
Copy `.env.example` to `.env.local`, fill in the 3 values, run `npm run dev`.


## Update: email-only login + Drive library
* Login now uses email + password only. Sign-up still asks for enrollment number AND email.
* Run supabase/upgrade-members.sql, then follow SETUP-DRIVE.md for the Library page.
