# Drawing on Vellum

This repo is public. Treat every commit as published.

- **Design brief:** `schematic.md` (what it does; rules for the code, folders, records, what each part gives; building the model from sheets; tests and limits). Read it before touching the code, then run `node tools/check_architecture.js`
- **Decisions and lessons:** `decisions.md` (each decision with its date and convo round, what is open, what was learned). Update it after meaningful work
- **Brief:** `vision.md` (the owner's own words; do not rewrite)
- **Convo:** `convo/` (Q&A rounds, never compacted), listed in `convo/README.md`. The latest round: `convo/convo v1.3.md`
- **What it must do:** `features/*.feature`
- **Every change to a drawing** goes through `app.doc.change()`; **every action** is a `V.command` or `V.tool` with help words
- **Database:** `database.json`, `supabase/003_vl2.sql` to `005_vl2_edits.sql` (`vl2_` tables). The `vl_` tables belong to 1.7.0, which is not in this repo: read only
- **Someone's own AI** (Bring your own AI): `AI.md`, `tools/vellum_ai.js`, `js/data/byoai.js`, `js/features/byoai.js`; a made-up sample: `tools/byoai_sample.js`
- **Building the model from sheets** ("build my Vellum sheets", or a pasted **Copy for AI** block): `schematic.md`, the section of that name
- **Tests:** `tools/test_all.sh` (`--logic` for the quick ones, `--coverage` for a table of the js/ lines they reach, from `tools/coverage.js`); browser tests use `tests/page.js`
- **Scripts:** `tools/bump_version.js <version> <#tint> "what changed"`; `tools/look.js ops.json <dir>` (pictures of a model); `tools/cmu_wall.js` and `tools/stud_wall.js` (walls as operations); `tools/make_project.js <pdfs> <sheets.csv> <out.vellum> [name]` (a project from PDFs, one sheet for each page; open it with Open a copy)
- **What to build next:** ask the owner to press **Usage → Copy for Claude**
- **Construction:** `research/07_wood_construction`, `research/08_cmu_construction`; the owner's planning in `planning/wood`, `planning/cmu`
- **Ideas and research:** `ideas/index.html`, `ideas/show_off.md`, `ideas/explorations/`, `research/README.md`
- **Version log:** `version log.md`
- **Archive:** `archive/` (done with, kept for the record: the 2.1.0 rewrite plan)

## Repo rules (public repo)

- **Privacy.** Never commit family or financial data, real names beyond a first name, school or location details, health details, credentials, or private documents. Use synthetic or redacted samples. Convo files are public too. If unsure whether something is private, ask the owner before committing.
- **Secrets.** Never commit service-role keys, passwords or other secret keys. The Supabase publishable key (`sb_publishable_...`) may appear in browser code (`js/data/cloud.js`), and nowhere else.
- **Before every commit,** scan the staged changes for emails, keys and phone numbers. Only `example.com` test addresses are allowed.
- **Database access.** Every `vl2_` table has row-level security on, with one owner-only policy through `public.platform_is_owner()`. Never put an email address in a policy; use `platform_is_owner()`.
- **No deletes from the app.** The app never deletes a row. Removing something sets `deleted = true`.
- **Browser storage.** Every localStorage key starts with the prefix `vl2.` (for example `vl2.unsaved.` and `vl2.prefs`).

The purpose is collaboration: a few sheets at a time, ask what is unclear, name sheets by their number.
