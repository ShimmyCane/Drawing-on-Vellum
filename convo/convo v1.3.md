# Drawing on Vellum: convo v1.3

2027-01-02. After the cleanup (2.2.16): the documents, what stays, what to explore next and the two open bugs. The owner's answers are copied as written.

## Questions

1. **The 2.1.0 rewrite folder.** It still says "being built", but the app is at 2.2.16, and its contract and schematics now live in the main docs.
   - Archive it: move it into an archive folder with a one-line note on what it was (suggested)
   - Delete it: it stays in the git history
   - Keep it as it is
2. **The twelve convo transcripts.** They are the record of your answers; `CLAUDE.md` says convo rounds are never compacted.
   - Keep them, add an index: one page listing each round and the decision it made (suggested)
   - Move them to an archive folder
   - Keep them as they are
3. **The overlapping briefs.** `vision.md`, `AI_BUILD.md`, `CLAUDE.md`, `ai/brief.md`, `schematic.md` and the contract cover much of the same ground.
   - One design brief and one decision record: `vision.md` stays word for word, the rest fold into two files (suggested)
   - Only trim what is out of date
   - Leave them
4. **The Frame it wall game.** The notes say a construction game reverses the "small inventions, not architecture" decision.
   - Move it to My Curiosities
   - Give it its own repo
   - Keep it here: teaching construction is part of Vellum now
5. **Skating tracks and shaded backs.** Each was used 3 times up to 1.7.0.
   - Remove them
   - Keep them, tuck them away
   - Keep them as they are (suggested)
6. **What to explore first.**
   - Accepting model parts: 504 proposed against 302 accepted, so make accepting part of drawing (suggested)
   - Level of detail by zoom
   - The research as checks on a detail: water, dew point, gravity, wind against a wall section
   - Tracing PDF sets: large sets from Dropbox
   - A field test on the iPad with the Pencil
7. **The two open bugs.** An empty print set made the sheet in use throws; stone and gravel hatches are slow on shapes with thousands of corners.
   - Fix both now (suggested)
   - Fix them with the next piece of work
   - Leave them

## Answers

> 1- ok 2,3 suggested 4- keep as is 5 keep the animation path 6- explore all with agents.

> 7 don’t wait for me. Fix bugs

## How I read it

- **1, "ok":** archive the rewrite folder. What is still true in it moves to a live place first: the contract goes into `schematic.md`, the scenarios go to `features/`, the list of examples to `ideas/show_off.md`. The rest (plan, options page, user report, old schematics) goes to `archive/rewrite-2.1.0/`.
- **2, suggested:** the rounds stay as they are, and `convo/README.md` lists each round and what it decided.
- **3, suggested:** one design brief, `schematic.md`, and one decision record, `decisions.md`. `vision.md` stays word for word. `CLAUDE.md` stays as the short file that points to them.
- **4, "keep as is":** the wall game and the Lessons stay in this repo. Teaching construction is part of Vellum now. This changes the decision of 2026-12-22, "small inventions, not architecture".
- **5, "keep the animation path":** the skating tracks stay. "Animation path" is read as the track sheets of convo v0.8. Shaded backs stay too, as they are. The animation itself was left in 1.7.0 (convo v1.2, question 12): 2.x keeps a sheet's track mark when a project comes over, but does not show it or play it. So nothing is removed, and nothing is brought back. Bringing the animation back would be new work, not started; say if that is what you meant.
- **6, "explore all with agents":** all five are explored at once, by helpers working side by side. Their findings go in `ideas/explorations/`. Nothing is built from them until you pick.
- **7, "don't wait for me":** both bugs are fixed now, without another round.
