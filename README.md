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

## Library folders (Notes / Practical Notes / Syllabus)
- The **Library** page is organised as folders: **Notes**, **Practical Notes** and **Syllabus**. Inside each folder, files are grouped into sub-folders by **subject** (created automatically from the Subject box).
- The **Upload** page (Study material) and the Library's big-file uploader both ask "Save in folder" first, so uploaders put every file in the right place.
- Run `supabase/upgrade-folders.sql` once (after `upgrade-members.sql`). Old files appear under Notes.
- To add another folder (for example "Previous papers"), add one line to `FOLDERS` in `lib/constants.ts`. No new SQL is needed.
- Suggested subject names for D.Pharm and B.Pharm are in `SUBJECT_SUGGESTIONS` in `lib/constants.ts`.

## Editing text without a developer
- Department name, contact details, programmes and faculty list: `data/site.ts`
- Notices, photos, notes, videos, alumni, gallery and user roles: from the website itself (Upload and Admin pages)

See `SETUP-STAFF.md` and `SETUP-AUTH.md` for the step-by-step checklists. Run `supabase/upgrade-auth.sql` after `upgrade-staff.sql`, then `upgrade-members.sql`, then `upgrade-folders.sql`.
