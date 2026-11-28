# Azekah Database (web)

The web app that replaces the Tel Azekah FileMaker database (`Azekah Database_UNITED_10NOV26.fmp12`).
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

## Record screens

- Lists: `/loci`, `/features`, `/baskets`, `/objects`, `/types`, `/botany`, with search, season/area filters and paging.
  Filters live in the address, so a filtered list can be bookmarked or shared.
- Records: `/loci/12/W1/100`, `/features/12/W1/506`, `/baskets/50020`, `/objects/50020/1`, `/types/BL101a`.
  A number used twice in FileMaker opens with `?dup=1` for the second record.
- The "Go to" box in the header accepts `12/W1/L100`, `AZK/24/S1/F706`, `50083` (basket) and `50083/1` (object).
- Locus, feature, basket and object numbers written inside text become links (docs/schema-design.md §5).
- Editing: `/edit/<type>/<id>`, reached from the Edit button. There is no sign-in yet, so editing only works
  where `EDITING_ENABLED=true` is set (it is in this PC's `.env.local`); keep it off on Railway until sign-in exists.
  Each save records old and new values in `change_log` and is refused if someone else saved the record first.
  Season, area and record numbers, stratigraphic relations, elevations, pottery readings and joins are not editable yet.

### Creating records (`/new/<type>`, same EDITING_ENABLED switch)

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
