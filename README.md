[README.md](https://github.com/user-attachments/files/35906093/README.md)
# Department of Pharmacy Website

Next.js 14 + Tailwind CSS + Supabase (login, database, PDF storage), hosted on Vercel.

## Roles
| Role | What they can do |
|------|------------------|
| Student | View notices, download notes / watch videos of their own programme, view the alumni registry |
| Alumni | Everything a student can, plus a profile in the Alumni Registry |
| Sub-admin | Post notices (with photo, highlight), upload PDFs and video links for **their own programme only**; delete **only their own** posts |
| Vice Admin | Upload for **all programmes**, delete anything, manage the gallery, make people Student / Alumni / Sub-admin. Cannot touch Admin or Vice Admin accounts |
| Admin | Everything, including making Vice Admins and other Admins |

Staff log in at `/staff-login` (link in the footer). Security is enforced inside the database (Row Level Security), not just by hiding buttons.

## Setup
1. Create a Supabase project, then run `supabase/schema.sql` and then `supabase/upgrade-staff.sql` in the SQL Editor.
2. In Vercel, add environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`), then redeploy.
3. Sign up on the website, then run the "make yourself admin" SQL at the bottom of `schema.sql`.

## Editing text without a developer
- Department name, contact details, programmes and faculty list: `data/site.ts`
- Notices, photos, notes, videos, alumni, gallery and user roles: from the website itself (Upload and Admin pages)

See `SETUP-STAFF.md` for the step-by-step checklist.
