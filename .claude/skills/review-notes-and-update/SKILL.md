---
name: review-notes-and-update
description: Read the feedback notes Drawing on Vellum saved to its Supabase table, turn them into project work (todo items, a new convo round), and mark notes done after a build. Use when asked to read notes, review feedback, or update notes for Drawing on Vellum.
---

# Review notes and update (Drawing on Vellum)

**Purpose:** the notes are the owner's feedback, left inside the app with the sheet on screen. This skill reads them and turns them into project work. It never edits the app's code without asking.

The project is fixed: **Drawing on Vellum**. Do not ask for a project name.

---

## 1. Input

- Optional: a status filter (`new` by default), or specific note ids.

## 2. Read the context

Read `schematic.md`, `todo.md`, `vision.md`, and the latest file in `convo/`. Read `decisions.md` for the decisions, what is open and the history.

## 3. Read the notes from the live database

Read the notes from the live table, never from a copy in the repo. Use the Supabase tools (`execute_sql`) on the Architecture project, `xabgankckrcuhcgdolrg`. If the tools are not connected, ask the owner to run the query and paste the rows.

Table: `public.vl2_notes`. Status is `new` or `done`. Columns: `id`, `project_id`, `sheet_id`, `body`, `status`, `created_at`, `deleted`, `updated_at`. All rows in this table belong to this app.

```sql
select id, project_id, sheet_id, body, status, created_at
from public.vl2_notes
where status = 'new' and deleted = false
order by created_at;
```

If the table cannot be reached, say so and work from pasted rows. Do not guess at notes you have not seen.

## 4. Group and classify

Group the notes by sheet (`sheet_id`) or by topic. For each group, say:
- what it asks for, in one sentence;
- whether it is already built (check `todo.md` and the code), a bug, a new feature, or a design question;
- any conflict with another note or with a rule in `CLAUDE.md`, and any ambiguity, with the choice you would make.

## 5. Write the result into the project, without rewriting old files

- Add new items to `todo.md` under a dated heading. Mark an item built only if the code shows it.
- Start a new convo file, `convo/convo vX.Y.md`, with the questions that need the owner's answer, and add its line to `convo/README.md`. Never compact or rewrite an old convo.
- Update `decisions.md` with this round's decisions and what is open.

Report: how many notes were read, how many are already built, how many need an answer, and the convo file to answer in.

## 6. Marking notes done

- **After a build,** mark every note from that round done. The owner reopens any that are still a problem.
- **A review with no build** marks nothing.
- Update only the ids that were read. Read the rows back, and say which ids were marked.
- Questions and unbuilt ideas stay in the convo, so a done mark loses nothing.

```sql
update public.vl2_notes
set status = 'done', updated_at = now()
where id in ('<id>', '<id>');
```

Do not change `body`, `sheet_id`, `project_id` or `created_at`. Those belong to the person who wrote the note.

---

## Rules

- **Never delete notes.** Do not set `deleted = true` unless the owner asks in writing for those exact rows, and say that it cannot be undone.
- **Keep the tester's words.** Never edit a note's id, time or body.
- **Privacy.** This repo is public. Copy note text only as written, and leave out anything personal. Never commit a database export or a dump of notes.
- **Secrets.** No service-role keys, passwords or personal data in the repo. Browser code gets the publishable key only.
- **Say what was not tested.** For example, real finger input or real device storage limits.
