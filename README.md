# Tellbook

Tellbook is the web app that replaces the Tel Azekah FileMaker database (`Azekah Database_UNITED_10NOV26.fmp12`).
Next.js 16 + MySQL 8, deployed on Railway.

- Design and data findings: [docs/schema-design.md](docs/schema-design.md)
- Database tables: [db/migrations/](db/migrations/) (`0001_initial.sql` is the full first schema)
- FileMaker export readers and profilers: `db/*.py`

## Run it on your PC

Needs Node.js 22 or newer.

```powershell
npm install
copy .env.example .env.local     # then put the database address in .env.local
npm run db:migrate               # creates the tables (safe to run again)
npm run dev                      # http://localhost:3000
```

`npm run db:migrate -- --list` shows which migrations are applied, without changing anything.

### Local MySQL on this PC

A portable MySQL 8.4 lives outside the repo in `..\.mysql-local\` (port 3307, reachable only from this PC).
Start it in its own PowerShell window and leave that window open while you work; Ctrl+C stops it:

```powershell
powershell -ExecutionPolicy Bypass -File "..\.mysql-local\start-mysql.ps1"
```

`.env.local` already points at it (database `azekah`). Deleting the `.mysql-local` folder removes MySQL and its data completely.

## Sign-in (Google accounts only)

Every page needs a signed-in team member; there are no passwords. An admin puts each person's
Google email on the team list (**Team** in the header, `/admin/users`) with a role:

| Role | Can |
|---|---|
| admin | everything, including the team list |
| supervisor | create and edit loci, features, baskets, objects, botany samples |
| registrar | create and edit objects, botany samples and pottery types; edit baskets |
| viewer | look only |

The rules live in `src/lib/permissions.ts`; buttons and the server checks both follow them.
Switching a person's access off signs them out on every device; "sign out everywhere" does that for a lost tablet.

**Set up Google sign-in (once per address the app runs at):**
1. https://console.cloud.google.com → create a project (e.g. "Azekah") → **APIs & Services → OAuth consent screen**:
   External, app name "Tellbook", your email as support contact; add the team as test users or publish the app.
2. **Credentials → Create credentials → OAuth client ID → Web application.**
   Authorized redirect URIs: `http://localhost:3000/auth/google/callback` and later `https://<railway domain>/auth/google/callback`.
3. Put the client ID and secret in `.env.local` (and later in Railway's Variables) as `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET`, plus `APP_URL` (the app's public address).
4. Add the first admin (your Google email), then sign in:
   ```powershell
   npm run user:add -- --email you@gmail.com --name "Your Name" --role admin
   ```

For testing on a developer PC only, `ALLOW_DEV_LOGIN=true` in `.env.local` enables `/auth/dev?email=…`
(sign in as a listed member without Google). It is ignored in production builds.

## Import the FileMaker data

Needs Python 3 and the export in `..\FileMaker\FM2026\Full Export\`. The load **replaces** all
excavation data in the database that `DATABASE_URL` points to, in one transaction.

```powershell
npm run db:build-import    # FileMaker export -> db/out/import.sql + review/import-issues.csv
npm run db:load            # loads db/out/import.sql
```

To check every link after a load, run `db/verify_import.sql` in a MySQL client; every "broken links" row must be 0.

### Images stored in FileMaker

1. In FileMaker (on a copy of the database), add the script from `db/filemaker/`:
   `python -I db/filemaker/make_export_script.py`, then
   `powershell -STA -ExecutionPolicy Bypass -File db\filemaker\copy-to-clipboard.ps1`, and paste it into
   Script Workspace. Running it saves every image to `FileMaker\FM2026\Container Export\`.
2. `npm run db:import-images` stores the files in `MEDIA_DIR` (default `..\media-store`), makes web-size and
   thumbnail copies (BMP/WMF are converted with Windows' own image tools first), and links them to the records.
   Run it again after every `npm run db:load`; files already processed are skipped.
3. Open any locus, feature, basket or object to see its images.

## Look and navigation

- Components: shadcn/ui (Radix) in `src/components/ui/`, icons from Lucide; app-level pieces in `src/components/app-ui.tsx`.
- Theme tokens in `src/app/globals.css`: warm stone neutrals with a terracotta accent; **light**, **dark** and
  **Sun** (high contrast for bright daylight), chosen from the sun/moon button or following the device.
- Desktop: collapsible sidebar. Tablets and phones: top bar plus a bottom tab bar; buttons grow to 44 px on touch screens.
- **Ctrl+K** (or `/`) opens the command palette: type `12/W1/L105`, `L105`, `50083`, `50083/1`, a type code or a word.
- Saving or creating a record shows a short confirmation at the top of the screen.
- Record pages (`src/components/record-shell.tsx`): a header that stays in view, tabs (Details · Stratigraphy ·
  Baskets · Objects · Images · History, depending on the record; the open tab is kept in the address, e.g. `#baskets`),
  and a side column with the summary and first images.
- Editors can click any value to change it in place (Enter saves, Ctrl+Enter in long text, Esc cancels); empty fields
  appear as "+ Field" buttons. Same checks, history and overwrite protection as the full Edit form.
- Photos open in a full-screen viewer: arrows or swipe to move, click to zoom and drag to pan, download the original.
- References (in text, stratigraphy, summaries) open the record's card in a side panel; links in a card stack with Back.
  Ctrl/⌘-click opens the full page instead.

## Overview (home page)

Built around the current season and the person's own area (chosen with "Area ▾"; saved on their account,
`app_user.home_area`, migration 0003): open loci in that area with "+ Basket", season totals, baskets per day,
"Needs attention" counts that link to filtered lists (`?nolocus=1`, `?nophase=1`, `?status=W`, `?dups=1`),
latest finds with photos, and recent changes (Everyone / Mine). Server details and the import review summary
are on the admin-only **System** page (account menu).

## Record screens

- Lists: `/loci`, `/features`, `/baskets`, `/objects`, `/types`, `/botany`, with search, season/area filters and paging.
  Filters live in the address, so a filtered list can be bookmarked or shared.
- Records: `/loci/12/W1/100`, `/features/12/W1/506`, `/baskets/50020`, `/objects/50020/1`, `/types/BL101a`.
  A number used twice in FileMaker opens with `?dup=1` for the second record.
- The "Go to" box in the header accepts `12/W1/L100`, `AZK/24/S1/F706`, `50083` (basket) and `50083/1` (object).
- Locus, feature, basket and object numbers written inside text become links (docs/schema-design.md §5).
- Editing: `/edit/<type>/<id>`, reached from the Edit button (shown only to roles that may edit).
  Each save records old and new values and who made them in `change_log`, and is refused if someone else saved the record first.
  Season, area and record numbers, stratigraphic relations, elevations, pottery readings and joins are not editable yet.

### Creating records (`/new/<type>`, by role)

| Where | Button | What it does |
|---|---|---|
| Loci list | + New locus | Season, area, next free locus number in that area (numbers run on across seasons) |
| Features list / a locus | + New feature / + Feature dug as this | Next free feature number (500–999); from a locus it is linked as "dug as" |
| A locus | + Basket | FileMaker's "NB": basket in this locus; suggests the next free number in the area's basket block |
| A basket | + Sub-basket | Copies locus, area, square, season and both levels from the parent (not offered on a sub-basket) |
| A basket | + Object | Serial suggested by material group: 1–39 clay/pottery, 40s bone/shell, 50s stone, 60–79 metal, 80s beads |
| A basket | + Botany sample | Archaeobotany sample from this basket |
| Types list | + New type | Pottery type code must be new |

Every suggested number can be changed; the save refuses a number that is already used and links to that record.
After creating, the full edit form opens. Choosing season 27 (the next one) adds the new season automatically.
Results and the review list are described in [docs/schema-design.md §6a](docs/schema-design.md).

## Deploy on Railway (first time)

1. In Railway, create a project, then **+ Create → Database → MySQL**.
2. **+ Create → GitHub Repo** and pick this repository. Railway reads `railway.json`:
   it builds the app, runs `npm run db:migrate` before each deploy, and checks `/api/health`.
3. On the new web service → **Variables**, add `DATABASE_URL` with the value `${{MySQL.MYSQL_URL}}`.
4. On the web service → **Settings → Networking → Generate Domain** to get a public address.

Every push to the `main` branch then deploys automatically.

## Changing the database

Never edit a migration that has already run on Railway. Add a new file such as
`db/migrations/0002_add_something.sql`; the next deploy applies it.
