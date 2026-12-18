# Google Drive library: one-time setup

Admin / Vice Admin upload big files on the website's **Library** page. The file
goes straight from the browser to YOUR Google Drive folder. Students open it
through the website; they never get a Drive link and never see any credential.

## 1. Run the SQL
Supabase -> SQL Editor -> run `supabase/upgrade-members.sql` (after the earlier files).

## 2. Make a Drive folder
Create a folder in Google Drive (e.g. "Pharm Website Files"). Keep it **Private**
(do NOT share it with "anyone with the link"). Open it and copy the ID from the URL:
`https://drive.google.com/drive/folders/<THIS-PART-IS-THE-ID>`

## 3. Create Google API credentials (5 minutes)
1. console.cloud.google.com -> create a project.
2. APIs & Services -> Library -> enable **Google Drive API**.
3. APIs & Services -> OAuth consent screen -> External -> fill app name + your email.
   Add the scope `.../auth/drive.file`. Add your own Google account as a Test user.
   **Then click "Publish app" (In production).** Important: while the app is in
   "Testing", Google expires the token after 7 days and uploads will suddenly stop.
   `drive.file` is a non-sensitive scope, so no Google review is needed.
4. Credentials -> Create credentials -> OAuth client ID -> type **Web application**.
   Authorized redirect URI: `https://developers.google.com/oauthplayground`.
   Copy the **Client ID** and **Client secret**.

## 4. Get the refresh token (once)
1. Open https://developers.google.com/oauthplayground
2. Gear icon -> tick "Use your own OAuth credentials" -> paste Client ID + secret.
3. In Step 1 type the scope `https://www.googleapis.com/auth/drive.file` -> Authorize APIs
   -> sign in with the Google account that OWNS the folder.
4. Step 2 -> "Exchange authorization code for tokens" -> copy the **Refresh token**.

## 5. Add the four secrets in Vercel
Project -> Settings -> Environment Variables (all environments), then redeploy:

| Name | Value |
|---|---|
| GOOGLE_CLIENT_ID | from step 3 |
| GOOGLE_CLIENT_SECRET | from step 3 |
| GOOGLE_REFRESH_TOKEN | from step 4 |
| GOOGLE_DRIVE_FOLDER_ID | from step 2 |

Never put these in the code, in GitHub, or in a variable starting with `NEXT_PUBLIC_`.

## Notes
* Only files uploaded through the website are visible to it (scope `drive.file`);
  files you drop into the folder by hand will not appear. Always upload via /library.
* Files count against the Google account's storage (15 GB free).
* Downloads are streamed through the website. On Vercel's free plan a single
  request can run for a limited time, so a very large file on a slow connection
  may be cut off. Typical PDFs/lecture videos up to a few hundred MB are fine.
* If you ever suspect a leak: Google Account -> Security -> Third-party access ->
  remove the app (kills the refresh token), then repeat step 4.
