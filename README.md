# Zoomology

A daily biology numbers game by Mostafa Khalifa. Seven numbers a day, 25 seconds each: the closer the guess, the sharper the microscope slide.

- **Daily game** — 7 (or 5) number questions, scored on the server so nobody can peek at answers. The score decides how many objective lenses the microscope climbs through.
- **Question of the day** — has its own link, `/qotd`, so students can skip the number game. A CAIE-style MCQ with an optional diagram, a one-line explanation, and a "why it's wrong" note for every wrong option.
- **Parties** — make a party, share the link, friends type a name to join (no account). Every party you're in shows on the home screen with today's results.
- **Guest or Google login** — everyone starts as a guest saved on their device; signing in with Google moves their progress into their account so it follows them anywhere.
- **Archive**, streaks, badges, sounds, screen shake and confetti.
- **Teacher area** at `/admin` — not linked anywhere; only Google accounts on the teacher list can open it.

Built with Next.js (hosted on Vercel) and Supabase (database + logins). Both have free plans that are plenty for a class.

---

## One-time setup (about 20 minutes)

### 1. Create the Supabase project
1. Go to <https://supabase.com>, sign up, and click **New project**. Pick a region close to your students (e.g. Frankfurt or Mumbai for Egypt). Save the database password somewhere safe.
2. When it's ready, open **SQL Editor → New query**, paste everything from [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
3. New query again: paste [`supabase/seed.sql`](supabase/seed.sql) and **Run**. This adds 40 starter number questions and 3 sample questions of the day.
4. New query again — make yourself a teacher (use the Gmail you'll sign in with):
   ```sql
   insert into public.admins (email) values ('your.email@gmail.com');
   ```

### 2. Turn on guest + Google logins in Supabase
1. **Authentication → Sign In / Providers**: switch on **Allow anonymous sign-ins** (this is how guests play without an account). Save.
2. **Authentication → Rate Limits**: raise **Anonymous sign-ins per hour** to something like **500**. The default (30 per hour per IP address) is too low for a classroom where everyone shares the school Wi-Fi.
3. **Google login** — you need a Google "OAuth client":
   1. Open <https://console.cloud.google.com/apis/credentials> (create a project if asked, e.g. "Zoomology").
   2. Set up the **OAuth consent screen**: External, app name "Zoomology", your email. Publish it (status **In production**) so any student can sign in.
   3. **Create credentials → OAuth client ID → Web application**.
   4. Under **Authorized redirect URIs** add the callback URL shown in Supabase at **Authentication → Sign In / Providers → Google** (it looks like `https://YOUR-PROJECT.supabase.co/auth/v1/callback`).
   5. Copy the **Client ID** and **Client secret** into that Google provider page in Supabase, switch it on, and save.

### 3. Deploy on Vercel
1. On <https://vercel.com>, click **Add New → Project** and import the `Zoomology` GitHub repo.
2. Before deploying, open **Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` — from Supabase **Project Settings → API** (the Project URL)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — the **anon / publishable** key from the same page (never the `service_role` / secret key)
3. Click **Deploy**. You'll get a link like `https://zoomology.vercel.app` (you can rename it under **Settings → Domains**).

### 4. Tell Supabase your site's address
In Supabase **Authentication → URL Configuration**:
- **Site URL**: your Vercel link, e.g. `https://zoomology.vercel.app`
- **Redirect URLs**: add `https://zoomology.vercel.app/**` (and `http://localhost:3000/**` if you'll run it on your computer)

### Students and blue points
A question of the day answered right on its own day earns 1 blue point. At 10, 20, 30… every teacher in `admins` gets an email (needs the Gmail setup below). `/admin` → **Students** shows who is online and everyone's points, with an edit button (editing never sends an email). Existing sites: run `supabase/update-2026-12-27.sql` once.

### 5. Daily emails (optional)
Sends signed-in students an email when the question of the day is up, from your own Gmail (free, about 500 emails a day).
1. If your database was made before 26 Dec 2026, run [`supabase/update-2026-12-26.sql`](supabase/update-2026-12-26.sql) in the SQL Editor.
2. Turn on 2-Step Verification for the Gmail account, then create an app password at <https://myaccount.google.com/apppasswords>.
3. In Vercel, add the environment variables `GMAIL_USER` and `GMAIL_APP_PASSWORD`, then redeploy.
4. In `/admin` → **Settings** → **Daily emails**: press **Send me a test**, then switch it on and pick the time.

If your site moves to a new address, run `update public.email_config set site_url = 'https://your-new-address';` in Supabase so the links follow it.

Done! Open your site, then go to `/admin` and sign in with your teacher Gmail.

---

## Using the teacher area (`/admin`)
- **Question of the day** — click any day on the calendar to write its question. Click a letter to mark the correct answer; each wrong option has a box for a one-line "why it's wrong". Paste a screenshot (Ctrl/Cmd+V) or upload an image for diagrams. **Save & go to next empty day** jumps straight to the next blank day, so you can fill a week in one sitting.
- **Batch** — download the spreadsheet template, fill one question per row in Google Sheets/Excel, copy the rows and paste them in. They go onto consecutive days from the start date you pick (days that already have a question are skipped unless you untick that box).
- **Number questions** — add, edit, switch off, or pin a question to a date. "Test the scoring with a guess" shows exactly how many points a guess would get.
- **Daily sets** — preview any day's slide. A day's set locks as soon as the first student plays it.
- **Settings** — 5 or 7 questions, seconds per question, and the time zone that decides when a new day starts (default Cairo).

To add another teacher, run `insert into public.admins (email) values ('their.email@gmail.com');` in the Supabase SQL Editor.

A note on past-paper questions: CAIE past-paper questions are Cambridge's copyright. Using them with your own students is normal teaching practice, but keep the site shared with your class rather than advertising it publicly, and note the paper in the "Source" box (e.g. `9700/12/M/J/24 Q7`).

## Running it on your computer (optional)
```bash
cp .env.example .env.local   # then paste your two Supabase values in
npm install
npm run dev                  # open http://localhost:3000
```

## How the pieces fit
| Folder | What's there |
| --- | --- |
| `app/` | Pages: home, `/play`, `/archive`, `/qotd`, `/p/[code]` (party), `/admin` |
| `components/` | Game, question-of-the-day card, parties, lens drawings, teacher tools |
| `lib/` | Supabase client, login handling, scoring/number helpers, sounds |
| `supabase/` | Database schema (tables, security rules, functions) and starter content |
| `public/logo.png`, `app/icon.png`, `app/favicon.ico`, `app/apple-icon.png` | Your logo and favicons (from your course site) — swap files with the same names to change them |

Scoring, streaks, party boards and answer checking all run inside the database (`supabase/schema.sql`), so students can't see answers before they guess or edit their scores.
