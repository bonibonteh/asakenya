# Setting up the ASA Kenya backend (Supabase)

You do this once. After that, officials add opportunities at `/admin.html` and nothing needs redeploying.

Status: the SQL passed 135 automated checks on a local Postgres, and the admin dashboard, Graduate Hub, events and announcements passed browser tests against a mock server. **Nothing has been tested against your real Supabase project yet. Step 9 is that test; please do it.**

## 1. Run the SQL (safe to repeat)
1. Supabase dashboard, open your project, then **SQL Editor**, then **New query**.
2. Paste the whole of `supabase/migrations/001_opportunities_and_roles.sql` and press **Run**. Expect "Success".
3. New query: paste `supabase/migrations/002_graduate_hub.sql` and **Run**.
4. New query: paste `supabase/migrations/003_events_and_announcements.sql` and **Run** (events and announcements for the dashboard).
5. New query: paste `supabase/migrations/004_staff_management.sql` and **Run** (lets administrators manage staff roles from the dashboard instead of writing SQL).
6. New query: paste `supabase/migrations/010_editor_signup_approval.sql` and **Run** (adds the verified-registration approval queue; editors may approve new accounts as editors, but cannot grant admin access).
These migrations are safe to re-run. They create tables with Row Level Security (RLS) switched on, so the public can only read published opportunities and approved portfolios.

## 2. Check the security rules (optional, recommended)
Paste `supabase/tests/rls_checks.sql` (run it after 001, 002 and 003) into the SQL Editor and run it. It makes test users inside a transaction and **always rolls back**, so it leaves no data. The result appears as a red error message beginning "ALL n CHECKS PASSED". That wording is expected. If it says "x OF n CHECKS FAILED", send me the list. (The test file needs the local stub only on a laptop; on Supabase it uses the real `auth` schema. If it complains about test users, skip it and rely on step 9.)

## 3. Registration and verification
If you want people to register on the website, switch **Allow new users to sign up** on under **Authentication → Sign In / Providers** and keep **Email** enabled. Configure email confirmation as desired. Only accounts that have verified their email can be approved for staff/editor access. If you want a staff-only site with no public registration, leave public sign-ups off and create accounts manually in step 4.

## 3a. Email delivery and "email rate limit exceeded" (required before public registration)
Supabase's built-in email service is for testing only. It sends **2 emails per hour for the whole project** and only to addresses that belong to your Supabase organisation team. Every sign-up confirmation and every password reset uses that same allowance, so a few people registering in one hour is enough to produce `email rate limit exceeded`. Supabase also allows one email per user every 60 seconds, and 30 sign-up/recovery requests per IP every 5 minutes.
The fix is a custom SMTP provider (Resend or Brevo), set up in the Supabase dashboard (this repo never holds SMTP secrets):
1. At the provider, verify your sending domain (add the SPF and DKIM DNS records it shows) and create an SMTP user/API key.
2. Supabase dashboard, **Authentication, then Emails (SMTP Settings)**: switch on **Enable custom SMTP**; enter the provider's host, port, username and password; sender address on the verified domain (for example `no-reply@yourdomain`) and sender name `ASAKenya`. Save.
3. **Authentication, then Rate Limits**: after custom SMTP is on, the default is 30 emails per hour. Raise **Rate limit for sending emails** if you expect more.
4. **Authentication, then URL Configuration** (this is what fixes confirmation links that open `localhost:3000`): **Site URL** = your live Vercel address, for example `https://YOUR-SITE.vercel.app` (never `http://localhost:3000`). **Redirect URLs** must include `https://YOUR-SITE.vercel.app/auth/confirm/` and `https://YOUR-SITE.vercel.app/admin`; for local testing also add `http://localhost:8000/auth/confirm/`. If the address sent by the sign-up form is not on this list, Supabase silently falls back to the Site URL, which is how links ended up on `localhost:3000`.
5. Keep **Confirm email** switched ON. Do not turn it off to get around the limit.
6. Keep the **Confirm signup** email template's link as `{{ .ConfirmationURL }}` so Supabase performs verification and redirects to the callback requested by the registration form. If you use a custom token-hash template instead, link to `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` (do not hard-code `/admin` or a different domain). The callback accepts both Supabase's normal confirmation redirect and this token-hash format.
7. Test with a real address that is not on your team: register, receive the email, click the link, and confirm that `/auth/confirm/` shows "Your email has been verified successfully. You can now log in to ASA Kenya." and then opens the login page. Confirmation does not sign the student in; staff access still depends on an administrator assigning a role. An expired or already-used link shows a clear message with a form to request a new one.
The registration page now shows a clear message when the limit is hit, waits 60 seconds before it allows another try, sends one request per click and never retries on its own. It cannot raise the limit; only the SMTP setup above does.
New accounts never get council or staff access automatically. After registering and verifying email, an administrator approves them under **Access requests** in the dashboard (editor role only; administrators are never granted from that page).

## 4. Create staff accounts
**Authentication, then Users, then Add user, then Create new user.** Enter the email and a password, and tick **Auto Confirm User**. Do this for yourself first, then each official.

## 5. Give roles (this is what makes someone staff)
A new user can log in but has **no access** until you give a role. In the SQL Editor:
```sql
-- first admin (you)
insert into public.staff_roles (user_id, role)
select id, 'admin' from auth.users where email = 'YOUR-EMAIL@example.com';

-- an official who can add and submit, but not publish
insert into public.staff_roles (user_id, role)
select id, 'editor' from auth.users where email = 'OFFICIAL@example.com';
```
Roles: **editor** adds and edits their own opportunity drafts and submits them for approval. **admin** approves, publishes, unpublishes, archives and deletes opportunities, manages events and announcements, and sees sign-ups and portfolios. After migration 004, administrators can also manage roles from the dashboard's **Staff and roles** page; the database still checks admin rights on every change, and nobody can change their own role there. After migration 010, approved editors and administrators also see **Access requests** and can approve verified new registrations for **editor** access only; the approval flow cannot grant administrator privileges.

## 6. Storage (poster and PDF uploads)

The website's upload forms accept files up to **25 MB**. After deploying this change, run migration `009_larger_uploads.sql` in the Supabase SQL Editor to apply the new bucket limit to the live project. This is a larger practical cap, not unlimited storage: your Supabase project's plan-level maximum, total storage quota, bandwidth and request limits still apply. The current browser implementation uses standard Storage uploads (not resumable/TUS uploads), so for files above 6 MB, Supabase recommends resumable uploads for greater reliability on unstable connections. For consistently larger files, integrate the Supabase resumable upload protocol before increasing this cap further.
Migration 001 creates the public bucket `opportunity-files` (25 MB limit; JPEG, PNG, WebP and PDF only) and its policies. Check under **Storage**: the bucket should exist. Uploads go to `<user id>/<random name>`. Users can only upload into their own folder.

## 7. Netlify and keys
This site is plain HTML with no build step, so **Netlify environment variables are not used**. The Supabase URL and the **publishable** key are in `config.js`; that key is designed to be public, and the database rules do the protecting.
- Never put the **secret / service_role** key or the database password in this repo or any page.
- If you ever rotate the publishable key, edit `config.js` and push.
Deploy by pushing to GitHub (Netlify publishes `main`).

## 8. Fill in official links
Edit `config.js`: put the confirmed BORAQS address in `OFFICIAL_LINKS.BORAQS`. Until then the roadmap shows "link to be confirmed".

## 9. Test (local, then live)
Run locally: in the project folder run `python3 -m http.server 8000` and open http://localhost:8000/admin.html. Then repeat on your live site.
1. **Email confirmation:** register a test account, open the newest confirmation email in the same browser, and confirm that `/auth/confirm/` completes verification and forwards to `/admin` without exposing tokens in the address bar.
2. **Public site, empty:** Student Hub and `#graduates` show "nothing published yet", with no errors.
3. **Login:** `/admin.html`. A wrong password shows a message. Your admin login works. Log out works.
4. **Editor flow:** log in as an editor, add an opportunity with a PDF or image, and **Submit for approval**. Check it is **not** on the public site.
5. **Admin flow:** log in as admin, open **Awaiting approval**, **Preview**, then **Confirm: publish**. Reload the public site: it appears with no redeploy. **Archive** it: it disappears.
6. **Editor limits:** the editor sees no Publish or Delete buttons.
7. **Forms:** submit the graduate interest form, the alert opt-in and a portfolio. In admin, open **Sign-ups and portfolios** to see them. Approve the portfolio and see it on the hub.
8. **Anonymous check:** in a private window, open `YOUR-URL/rest/v1/opportunities?select=*` with only the apikey header (or just trust the SQL test in step 2). The public must not be able to read drafts or `created_by`.

## 10. Email alerts
The site does **not** send emails, and says so on the page. The sign-up list records interest only. Sending later needs an email service (Supabase Edge Function plus a provider such as Resend); tell me when you want it. Do not announce alerts until that exists.

## Troubleshooting
- "The database tables are not set up yet": run step 1.
- "You do not have permission": the account has no role (step 5), or an editor tried an admin action.
- Password reset email: set **Authentication, then URL Configuration, then Site URL** to your site address.
- Upload refused: file over 5 MB or not JPG, PNG, WebP or PDF.
- "Staff management is not switched on yet" on the Staff and roles page: run migration 004 (step 1.5), then reload.

## The dashboard
Open `/admin` on your site address (it redirects to `/admin/login` when you are signed out). Menu: Overview (statistics and analytics), Opportunities (search, filters, sorting, CSV export), Add opportunity, Events, Announcements, Sign-ups and portfolios, Staff and roles. Events and announcements are administrator-only. The login page is not linked from the public site and is marked noindex.
What appears on the public site, with no redeploy:
- Published **opportunities** in the Student Hub and the Graduate Hub finder.
- Published **events** on the Events page (they sit alongside the events already built into the site).
- Published **announcements** in the Journal section.
Drafts, pending and archived items are never public. Unpublish or archive removes an item from the site at once.

## Student Hub submissions (migration 005)
Run `supabase/migrations/005_student_submissions.sql` in the SQL Editor (after 001-003; 004 is optional staff management). It creates the `student_submissions` table and a PRIVATE `student-submissions` bucket (5 MB; JPG, PNG, WebP, PDF).
- Students submit from the Student Hub page ("Submit an opportunity"). Records start as pending and are visible only to administrators.
- Admin: **Student submissions** in the sidebar. Open a submission, open or download its attachment (short-lived signed link), approve or reject, or "Create opportunity draft" to publish it through Opportunities. Approving alone never publishes.
- Without migration 005 the admin section shows "not switched on yet" and the public form shows an unavailable message.
- Category pages still use the contact form (Formspree) for their own "Submit" buttons.

## Deploying on any domain or host
The site is plain static files with no build step and no hard-coded domain. Every link is relative, and the Supabase address and publishable key come from `config.js`.
- **Netlify:** `netlify.toml` (and `_redirects`) serve `/admin` from `admin.html`.
- **Vercel:** `vercel.json` does the same. Leave Root Directory as the repo root and leave Build Command and Output Directory empty.
- **Cloudflare Pages:** `_redirects` is read automatically. No build command; output directory `/`.
- **Any other static host** (GitHub Pages, S3, shared hosting): upload the files as they are. If the host cannot rewrite URLs, the dashboard is always available at `/admin.html`.
- **After moving to a new domain:** in Supabase, set Authentication, then URL Configuration, then Site URL to the new address and add it under Redirect URLs. Password-reset emails use this.
- The site must sit at the root of its domain (`https://example.org/`), not in a sub-folder.

## Workspace layout and dark mode (migration 012)
Run `supabase/migrations/012_workspace_preferences.sql` in the SQL Editor (after 001). It creates `workspace_preferences`: one row per signed-in person holding light/dark mode, their widget layout (order, hidden, sizes, pinned) and private notes. Each person can read and write only their own row; visitors have no access; it cannot grant or change any role. Until it is run, the dashboard still works and layouts are kept in that browser only (a message says so).
A person's position (President, Treasurer, University Representative…) and chapter are chosen at sign-up or under My profile. They only change how the workspace looks and never give access.

## Executive workspace (migration 013)
Run `supabase/migrations/013_executive_workspace.sql` in the SQL Editor (after 001). It adds meetings (with attendance), tasks, documents (private storage bucket `executive-documents`, 25 MB, PDF/Word/Excel/PowerPoint/images), monthly chapter reports and collaboration / national initiatives.
**Access is executive only.** Only an administrator can give someone a position (dashboard menu: Executive team, by the person's account email; they must have registered first). Assigning a position also gives them the "editor" dashboard role if they have none. Without a position, an account sees none of this data, and the database refuses it even if someone calls it directly. University Representatives file reports for their own chapter only; administrators can do everything. Positions people pick for themselves at sign-up only change how their dashboard looks.

## Meetings open to everyone (migration 014)
Run `supabase/migrations/014_shared_meetings.sql` after 013. When an executive schedules a meeting they choose who can see it: "Executive team only" (default) or "Everyone with a dashboard login". Shared meetings show their title, category, date, time, venue and Join link, plus dashboard reminders, to every signed-in staff account. The agenda, attendance and documents always stay executive only. Visitors on the public site see nothing.

## Posters on the public site
No migration is needed. Posters uploaded in the dashboard are stored in the public `opportunity-files` bucket and their address is saved in `file_url` (opportunities) or `image_url` (events). The public Student Hub, Graduate Hub and Events pages now show the poster as the card cover (JPG, PNG or WebP). A PDF or a missing poster shows a designed fallback cover. Each card opens its own page: `#opportunity/<id>` or `#event/<id>`.

## University Representative workspace (migration 015)
Run `supabase/migrations/015_university_workspace.sql` after 013 and 014 (already applied to the live project). University Representatives (position set by an administrator) get a University workspace: overview, events, opportunities, reports, gallery, submission history and content performance. Events and opportunities reuse the existing tables and approval flow; the database stamps them with the representative's own university. Only administrators approve. Approved items appear on the public Events and Student Hub pages, and approved photos in the Journal gallery. Reports stay private to the executive.
