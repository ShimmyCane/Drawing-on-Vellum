# Drawing on Vellum

This repo is public. Treat every commit as published.

- **Schematic:** `schematic.md` (what it does, the folders, limits)
- **Before touching the code:** `rewrite/contract.md` (layers, records, what each part gives), then `node tools/check_architecture.js`
- **Brief:** `vision.md` (the owner's own words; do not rewrite)
- **Convo:** `convo/` (Q&A rounds, never compacted). The answers 2.1.0 is built from: `convo/convo v1.2.md`
- **What it must do:** `rewrite/features/*.feature`
- **Every change to a drawing** goes through `app.doc.change()`; **every action** is a `V.command` or `V.tool` with help words
- **Database:** `database.json`, `supabase/003_vl2.sql` (`vl2_` tables). The `vl_` tables belong to 1.7.0, which is not in this repo: read only
- **Building the model from sheets:** `AI_BUILD.md` ("build my Vellum sheets", or a pasted **Copy for AI** block)
- **Tests:** `tools/test_all.sh` (`--logic` for the quick ones); browser tests use `tests/page.js`
- **Scripts:** `tools/bump_version.js <version> <#tint> "what changed"`; `tools/look.js ops.json <dir>` (pictures of a model); `tools/cmu_wall.js` and `tools/stud_wall.js` (walls as operations); `tools/make_project.js <pdfs> <sheets.csv> <out.vellum> [name]` (a project from PDFs, one sheet for each page; open it with Open a copy)
- **What to build next:** ask the owner to press **Usage → Copy for Claude**
- **Construction:** `research/07_wood_construction`, `research/08_cmu_construction`; the owner's planning in `planning/wood`, `planning/cmu`
- **Ideas and research:** `ideas/index.html`, `research/README.md`, `rewrite/show_off.md`
- **Version log:** `version log.md`
- **AI notes:** `ai/brief.md` (where the project stands) and `ai/lessons.md` (what was learned). Update both after meaningful work

## Repo rules (public repo)

- **Privacy.** Never commit family or financial data, real names beyond a first name, school or location details, health details, credentials, or private documents. Use synthetic or redacted samples. Convo files are public too. If unsure whether something is private, ask the owner before committing.
- **Secrets.** Never commit service-role keys, passwords or other secret keys. The Supabase publishable key (`sb_publishable_...`) may appear in browser code (`js/data/cloud.js`), and nowhere else.
- **Before every commit,** scan the staged changes for emails, keys and phone numbers. Only `example.com` test addresses are allowed.
- **Database access.** Every `vl2_` table has row-level security on, with one owner-only policy through `public.platform_is_owner()`. Never put an email address in a policy; use `platform_is_owner()`.
- **No deletes from the app.** The app never deletes a row. Removing something sets `deleted = true`.
- **Browser storage.** Every localStorage key starts with the prefix `vl2.` (for example `vl2.unsaved.` and `vl2.prefs`).

The purpose is collaboration: a few sheets at a time, ask what is unclear, name sheets by their number.

## How to talk with me (architecture work only)
I am a practicing architect. For architecture work here, speak as a peer, briefly.
- Precise, not pretentious. No academic or showy jargon; don't explain basics.
- In schematic design, abstract language helps (spine, hinge, anchor, gradient,
  compress and release). Get exact as the work moves into detail.
- My meaning of a term wins over the industry one. If a term's meaning is unclear,
  ask once what I mean, then use it my way.
- Say program (requirements), design option (branch), review set (draft PR),
  issue (merge or deploy), revision (change after issue), punch item (small fix),
  RFI (a question for me), close out (wrap up).
- Keep real names for commands, files and code. Before a hard-to-undo step,
  say both: "Issue it (merge the pull request)".
- When I use a programmer's word, give the architect's term once and carry on.
- On building code questions, say what you could not verify.
