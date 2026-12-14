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

The code lives in `C:\Work\TellBook`; the data folders stay in `C:\MA\Azekah\Azekah 2026`.
A portable MySQL 8.4 lives there in `C:\MA\Azekah\Azekah 2026\.mysql-local\` (port 3307, reachable only from this PC).
Start it in its own PowerShell window and leave that window open while you work; Ctrl+C stops it:

```powershell
powershell -ExecutionPolicy Bypass -File "C:\MA\Azekah\Azekah 2026\.mysql-local\start-mysql.ps1"
```

`.env.local` already points at it (database `azekah`). Deleting the `.mysql-local` folder removes MySQL and its data completely.

## Sign-in (Google accounts only)

Every page needs a signed-in team member; there are no passwords. An admin puts each person's
Google email on the team list (**Team** in the header, `/admin/users`) with a role:

| Role | Can (as first set up; an admin can change this on **Role rights**) |
|---|---|
| admin | everything, including the team list and role rights (cannot be limited) |
| supervisor | add, change and delete loci, features, baskets, objects; add and change botany samples |
| registrar | add, change and delete objects; add and change botany samples and pottery types; change baskets |
| viewer | look only |

### Managing permissions

- **Role rights** (account menu, `/admin/rights`): a grid of record types × roles with three ticks each:
  **Add**, **Change** (includes images, pottery readings, levels, relations) and **Delete** (loci, features,
  baskets, objects only). Admins tick, and each tick is saved right away (no Save button); everyone else sees it read-only, so they know what their role may do.
  Stored in table `role_permission` (migration 0009); admins are not in it, they may always do everything.
- **Areas** (Team page, per person): tick the areas someone may change records in; none ticked = all areas. In other
  areas they can only look: no Add/Edit/Delete buttons, and the server refuses changes ("You can change records only
  in your own area (S1)…"). Objects and botany samples follow their basket's area; pottery types have no area.
  Stored in `user_area`.
- **Team page**: the team list fills the page; **Add a team member** (top right) opens a short form; role, access and areas save as you change them (no Save buttons; a note pops up); a person's areas open in a window where each tick saves. **Remove**:
  someone who never entered or changed anything is deleted completely; anyone else moves to the **Removed** list
  (`app_user.removed_at`, access off) so History keeps their name, and **Bring back** returns them with access off.
- Role, access, area and role-rights changes are written to `change_log` (entity `app_user` / `role_rights`).
- In code: `can(user, action, entity, area?)` in `src/lib/permissions.ts`; the signed-in user carries their role's
  rights and areas (`src/lib/auth.ts`), and `requirePermission(action, entity, recordId)` looks up the record's area
  (`src/lib/record-area.ts`).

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

Needs Python 3 and the export in `C:\MA\Azekah\Azekah 2026\FileMaker\FM2026\Full Export\` (give that folder to `db:build-import`, see below). The load **replaces** all
excavation data in the database that `DATABASE_URL` points to, in one transaction.

```powershell
npm run db:build-import -- "C:\MA\Azekah\Azekah 2026\FileMaker\FM2026\Full Export"    # FileMaker export -> db/out/import.sql + review/import-issues.csv
npm run db:load            # loads db/out/import.sql
```

To check every link after a load, run `db/verify_import.sql` in a MySQL client; every "broken links" row must be 0.

### Images stored in FileMaker

1. In FileMaker (on a copy of the database), add the script from `db/filemaker/`:
   `python -I db/filemaker/make_export_script.py`, then
   `powershell -STA -ExecutionPolicy Bypass -File db\filemaker\copy-to-clipboard.ps1`, and paste it into
   Script Workspace. Running it saves every image to `C:\MA\Azekah\Azekah 2026\FileMaker\FM2026\Container Export\`.
2. `npm run db:import-images -- "C:\MA\Azekah\Azekah 2026\FileMaker\FM2026\Container Export"` stores the files in `MEDIA_DIR` (`.env.local`: `C:\MA\Azekah\Azekah 2026\media-store`), makes web-size and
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
- Photos open, on a computer, in a floating window over the right side of the page, so the record stays readable
  and editable beside it: drag it by its title bar, resize it from the corner (the place is remembered on that device),
  ⤢ for full screen. Phones and tablets get the full-screen viewer. Arrows or swipe to move, click to zoom and drag to
  pan, download the original, Esc closes.
- Previous / next (‹ 3 / 12 › in the record's header, or the ← → keys). A record opened from the loci, features,
  baskets or objects list steps through that list with its filters, column filters and sort (`?list=…`,
  src/lib/list-context.ts). Otherwise: a locus or feature steps through its season and area, a basket through the
  baskets of its locus (order of the locus's Baskets tab), an object through the objects of its basket.
- Searching a list for a record number (L411, 14/W1/L411, F506, 52532, 52532/50) shows the record itself first
  (several rows when the number exists in several seasons or twice), then **Mentioned in**: every locus, feature,
  basket or object whose text refers to it, with the field and the sentence (src/lib/mentions.ts: same parser and
  season / area rules as the links in text). "Search every text…" switches to a plain search (`?text=1`).
  Ctrl+K offers "Where … is mentioned" for these searches.
- Back to where you were (on this device): Loci, Features, Baskets, Objects… in the menu open the record of that kind
  viewed last (its number is shown next to the name), so moving from a basket to its locus and back needs no search.
  From inside a section the same item opens its list as it was left (filters, sort, page). Each list also shows
  "Recently viewed", and Ctrl+K lists them before typing (src/components/recent.tsx, nav-links.tsx).
- Column headers (every table): click for A → Z / Z → A and a filter that fits the column: tick values (with counts,
  as in Excel), locus / feature numbers as in FileMaker ("L411, L412", "14/W1/L411"), basket numbers ("52532, 52540..52560"),
  "contains" for long text, or from–to for levels, counts and dates. Filters on several columns combine (e.g. W1 + L411 +
  Pottery + status +), and previous / next on a record opened from that list stays within it. On the list pages the
  filter is in the address (`f.period=LB|LB III`, `f.level=330..340`, `f.opened=2014-08-01..`, see src/lib/col-filters.ts),
  shown as a chip, kept when paging and searching; the lists are described once in `LISTS` in src/lib/data.ts.
  Tables inside a record filter in the browser ("Showing 4 of 6 · Clear filter"). The open tab is kept, and the list name links
  back to the list at the right page. Arrows typed in a field or in the image window are not used for this.
- References (in text, stratigraphy, summaries) open the record's card in a side panel; links in a card stack with Back.
  Ctrl/⌘-click opens the full page instead.

## Overview (home page)

Built around the current season and the person's own area (chosen with "Area ▾"; saved on their account,
`app_user.home_area`, migration 0003): open loci in that area with "+ Basket", season totals, baskets per day,
"Needs attention" counts that link to filtered lists (`?nolocus=1`, `?nophase=1`, `?status=W`, `?dups=1`),
latest finds with photos, and recent changes (Everyone / Mine). Server details and the import review summary
are on the admin-only **System** page (account menu).

## Suggestions (improvement ideas from the team)

- **Suggest an improvement** (lightbulb: bottom of the sidebar, top bar on phones, button on the Suggestions page)
  opens a short form from any page: kind (new feature / something's wrong / change something), title, details,
  and, ticked by default, a link to the page the person was on.
- **Suggestions** page (`/suggestions`, sidebar and account menu): everyone sees all suggestions, gives a +1 to the
  ones they want too (the author's own +1 is counted), and sorts by most +1s or newest. Tabs: Open, Done, Not now, Mine, All.
- Admins see how many suggestions are still *New* next to "Suggestions", and use **Answer** on each one to set
  the status (New, Planned, Done, Not now) and write a reply the whole team sees, or delete a duplicate.
- Tables `suggestion` and `suggestion_vote` (migration 0004).

## Record screens

- Lists: `/loci`, `/features`, `/baskets`, `/objects`, `/types`, `/botany`, with search, season/area filters and paging.
  Filters live in the address, so a filtered list can be bookmarked or shared.
- Records: `/loci/12/W1/100`, `/features/12/W1/506`, `/baskets/50020`, `/objects/50020/1`, `/types/BL101a`.
  A number used twice in FileMaker opens with `?dup=1` for the second record.
- The "Go to" box in the header accepts `12/W1/L100`, `AZK/24/S1/F706`, `50083` (basket) and `50083/1` (object).
- Locus, feature, basket and object numbers written inside text become links (docs/schema-design.md §5).
- Editing: `/edit/<type>/<id>`, reached from the Edit button (shown only to roles that may edit).
  Each save records old and new values and who made them in `change_log`, and is refused if someone else saved the record first.
  Season, area and record numbers and object joins are not editable yet.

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
Loci, features and baskets are created on one screen, laid out like their card (number on top, then the card's sections);
the new record's card opens after saving. A sub-basket gets the next free number of the area's block, never its parent's.

### Editing what belongs to a record, and deleting

- Basket card: the pottery reading is on the Details tab (under the comment) and the basket's objects are listed under the
  summary (with "+ Object"). The **Levels** tab holds the basket's levels: upper ("From level") and lower ("Level"),
  several of each on a sloping surface, each with ITM coordinates and a note (table `basket_level`, migration 0005;
  the FileMaker From level / Level / Easting / Northing were copied in). The summary shows the highest From level and the
  lowest Level, with "×n" when several were measured; the lists sort and filter by the same two values.
- Pottery reading (basket), levels (basket), elevations (feature): **Edit** turns the table into rows to fill in (+ Add row, bin, Save).
- Stratigraphy (locus, feature): add a relation (above, below, abuts…) to L412, F506, 13/W1/L412, or text such as "bulk";
  × removes one. Relations recorded on other records that point here are shown beside them.
- **Delete** (locus, feature, basket, object; roles with the Delete right, in their own areas): asks "Are you sure?", and refuses while
  something still depends on the record (its baskets, objects, sub-baskets, relations recorded on others…). The whole
  deleted row is kept in the change history. Every change above is in the record's History.
- Fields taken off the screens at the team's request (data kept in the database): locus Context, Levels as written,
  Relevant for report and the whole Finds and report section (`hidden` in src/lib/entities.ts).
- Tabs with wide tables (a locus's baskets and objects, a basket's sub-baskets and objects) use the full page width;
  records without images have no Images tab. Choosing season 27 (the next one) adds the new season automatically.

### Adding images

- **Add photos** (record header and Images tab; roles that may edit the record): choose Photo / Plan / Drawing / Other
  and an optional note, then **Take photo** (phones and tablets: opens the camera), **Choose images**, or drop files
  on the window. Up to 30 MB each; JPEG, PNG, TIFF, WebP. iPhones turn HEIC photos into JPEG when uploading from the
  browser (the file picker does not ask for HEIC on purpose: the server cannot read it). Files are sent one at a time with progress (`/api/media/upload`, src/lib/photos.ts).
- Stored like the imported images: the untouched file in `orig/`, 1600 px and 400 px JPEGs in `web/` and `thumb/`,
  upright by the camera's rotation flag, with the photo date from the file. A file already stored is linked again,
  not stored twice. File names are never matched to the photo names FileMaker recorded ("not attached yet"):
  cameras and memory cards reuse numbers, so every upload is a new image.
- **Arrange / remove** (Images tab): ← → change the order (`media_link.seq`; migration 0006 saved the old order, plans
  first); the first image is the one on lists and printed cards. The bin offers **Remove from here** (off this record
  only; it stays on its other records) or **Delete everywhere**. Every add, move and removal is in the record's History.
- **Delete an image** (viewer: **Delete** under the image, or the bin on the Images tab): the image disappears from
  every record it is on, and each of those records' History says "deleted …". Only for someone who may change
  all of those records (role and areas) (a supervisor cannot delete an image that is also on a pottery type; they can remove it from
  their own record). It is marked deleted (`media.deleted_at`), not erased: the files stay in storage, so an admin can
  bring it back in the database.
- The upload route is left out of `src/proxy.ts` (the proxy would cut request bodies at 10 MB) and checks sign-in itself.
- **Tags** (under the image in the viewer): one image can be on several records — a photo showing L412 and F506, a
  plan of a whole area. The strip lists every record the image is on (each a link; the record you came from is ringed).
  **+ Tag** finds records by what you type: `L412`, `F506`, `412`, `24/W1/L412`, a basket `52532`, an object
  `52532/50`, a pottery type code; records of the image's own season and area come first. × takes the image off that
  record. Tags are simply `media_link` rows (src/lib/photo-tags.ts, `/api/media/<id>/tags`, `/api/media/targets`);
  you can tag only on records your role may edit, and each tag is in that record's History.

### Advanced filter

**Advanced filter** (next to Show on every list page) finds records with several conditions, like FileMaker's find requests:

- A **request** finds records that match all of its conditions (AND). **Or another request** adds a second set: records
  that match any request are shown (OR). **Omit records…** takes the records an omit request matches out of the result.
  Example: (Area is any of A1, T2 · Season between 20 and 25) or (Area S1 · Season 26), omit (Status --).
- A condition is *field · operator · value*. The fields are every field of the record card (not those hidden at the
  team's request), **Season** and **Area** (several at once, or a range of seasons), and fields of related records:
  a basket's locus, pottery readings and objects; a locus's baskets, readings and objects; an object's basket, locus and
  pottery type; "has images". A related-record condition holds when any related record matches; "is none of" /
  "does not contain" mean that none of them does (e.g. baskets with no LB reading).
- Operators by kind: is any of / is none of (a checklist of the values in the list now, with counts), contains,
  is exactly, starts with, =, ≠, at least, at most, between, on / before / after, yes / no, is empty. Locus, feature
  and basket numbers are typed as in the column filters ("L411, L412", "14/W1/L411", "52530..52560").
- The **is any of / is none of** checklist offers only the values (and counts) still possible under the filter's
  other conditions: in a find request, its other conditions minus the omit requests (other find requests are OR'ed, so
  they do not narrow it); in an omit request, the records the find requests return, minus the other omit requests,
  narrowed by its own other conditions. Unfinished conditions are ignored. A ticked value that is no longer possible
  stays at the top, greyed with 0, so it can be unticked; **Show all values** switches to every value in the list.
  (`advContextWhere` in `src/lib/adv-sql.ts`; the window sends `spec=…&at=request.condition` to `/api/adv-filter`.)
- The window counts the matching records while you build the filter. It works together with the search box, the
  Season / Area selects and the column filters (all must match).
- The filter is one address parameter, `f.adv=` (JSON), handled like a column filter, so Excel, Print cards, paging,
  sorting and previous / next on records follow it, and a filtered list can be bookmarked or shared. It is shown as a
  chip ("Advanced: …"); × removes it. Fields and operators come only from the catalog in `src/lib/adv-filter.ts`
  (SQL in `src/lib/adv-sql.ts`); values are always query parameters. Counts and checklists: `/api/adv-filter`.

### Saved filters

**Saved filters** (next to Advanced filter on every list page) keeps each person's named filters for that list:

- **Save the filter you have now** stores the search, Season / Area and the list's other selects and yes/no flags,
  column filters, the advanced filter and the sort (not the page number) under a name. Saving under a name already used
  on that list (ignoring case) replaces that filter.
- Click a saved filter to open it. The one that is open now is ticked, and its name shows on the button.
  ✎ renames, 🗑 deletes (after a confirmation).
- Saved filters are private: everyone sees only their own, on each list separately (every signed-in role may save
  them). They are removed with the person's account.
- Table `saved_filter` (migration 0008), one row per filter, with the filter as a normalized query string
  (`src/lib/saved-filter-query.ts`). Actions in `src/app/saved-filter-actions.ts` (at most 100 filters per list per
  person); menu in `src/components/saved-filters.tsx` and `saved-filters-menu.tsx`.

### Excel export and printed cards

- **Excel** (every list page, every signed-in user): the list as it is filtered and sorted now — search, season, area,
  column-header filters — as an .xlsx file (`/api/export/<list>`, src/lib/export.ts). Columns: the record's
  identification (without the duplicate number, "Dup"), then every field shown on the record page (hidden fields left
  out), then counts / levels / pottery reading. Dates are real Excel dates, levels and numbers are numbers; header row frozen with filters. Up to 60,000 rows.
- **Excel with an Advanced filter** adds a column for each field the filter uses (find and omit requests, in filter
  order) that is not a column already, right after the identification, with a blue header and the field's label: e.g.
  baskets found by Locus period and Content get a **Locus period** column. Related-record fields (pottery reading
  period, object material, a locus's basket content…) show every distinct value of the record's related records in one
  cell ("Bones, Flint, Pottery"); yes/no fields (has images) show Yes / No. Columns come only from the catalog in
  `src/lib/adv-filter.ts` (`advColumnsOf` in src/lib/export.ts); without an advanced filter the file is unchanged.
- **Print** (record page) opens the record as an A4 card in a new tab (`/print/<locus|feature|basket|object>/<id>`):
  identification, filled fields, stratigraphy, and what a paper card needs (a locus's baskets and objects, a basket's
  levels, pottery reading and objects, a feature's elevations, an object's joins), plus up to two images.
- **Print cards** (loci, features, baskets, objects lists) prints every card of the filtered list, one per page
  (`/print/list/<list>?…`, first 300 — narrow the list for more). "Hide images" for a lighter print job.
  The cards are black on white whatever the screen theme.
Results and the review list are described in [docs/schema-design.md §6a](docs/schema-design.md).

## Deploy on Railway (first time)

Railway runs three services: the app (from GitHub), **MySQL**, and a **Bucket** for the images
(about 9 GB; the app checks sign-in, then hands the browser a one-hour link to the file).

1. In Railway, create a project, then **+ Create → Database → MySQL** and **+ Create → Bucket**.
2. **+ Create → GitHub Repo** and pick this repository. Railway reads `railway.json`:
   it builds the app and checks `/api/health`. `npm start` applies any new migrations before the app starts
   (deploy log: "Database is up to date." or "… migration(s) applied."); if one fails, the new version does not
   start and Railway keeps the previous one running.
3. On the web service → **Settings → Networking → Generate Domain** to get its public address.
4. On the web service → **Variables** (`Bucket` / `MySQL` = the services' names in your project):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{MySQL.MYSQL_URL}}` |
   | `APP_URL` | `https://<the generated domain>` |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from the Google console (same as `.env.local`) |
   | `S3_BUCKET` | `${{Bucket.BUCKET}}` |
   | `S3_ENDPOINT` | `${{Bucket.ENDPOINT}}` |
   | `S3_REGION` | `${{Bucket.REGION}}` |
   | `S3_ACCESS_KEY_ID` | `${{Bucket.ACCESS_KEY_ID}}` |
   | `S3_SECRET_ACCESS_KEY` | `${{Bucket.SECRET_ACCESS_KEY}}` |
   | `GITHUB_TOKEN` | optional: lets admins turn a suggestion into a GitHub issue ("ToDo"). GitHub → Settings → Developer settings → Fine-grained tokens: only the code repository, permission "Issues: Read and write" |
   | `GITHUB_REPO` | optional: where those issues go, `owner/name` (default `Eftcha/lmlk`) |

   Never set `ALLOW_DEV_LOGIN` on Railway. If the first deploy failed because these were not set yet,
   press **Deploy** (or **Redeploy**) on the web service once they are.
5. In the Google console → the OAuth client → add the redirect URI `https://<the generated domain>/auth/google/callback`.
6. Wait for the deploy to finish (it creates the empty tables), then copy the data from this PC.
   Create `C:\Work\TellBook\.env.railway` (never committed) with:
   ```
   RAILWAY_DATABASE_URL=<MySQL service → Variables → MYSQL_PUBLIC_URL>
   S3_BUCKET=<Bucket → Credentials: bucket name>
   S3_ENDPOINT=<…endpoint>
   S3_REGION=<…region>
   S3_ACCESS_KEY_ID=<…access key id>
   S3_SECRET_ACCESS_KEY=<…secret access key>
   ```
   Then, with the local MySQL running:
   ```powershell
   npm run railway:copy-db          # all records, images' records and the team list (about 40 MB)
   npm run railway:upload-media     # the image files; safe to stop and run again, it skips what is there
   ```
   `railway:copy-db` refuses to run if Railway already has records (`--force` overwrites matching rows),
   or if the two databases are on different migrations (deploy first). `railway:upload-media -- --dry` only counts.
7. Open the domain and sign in with Google.

Every push to the `main` branch then deploys automatically. After go-live, Railway is the real database:
do not run `db:load` or `railway:copy-db` against it again.

## Changing the database

Never edit a migration that has already run on Railway. Add a new file such as
`db/migrations/0002_add_something.sql`; the next deploy applies it.
