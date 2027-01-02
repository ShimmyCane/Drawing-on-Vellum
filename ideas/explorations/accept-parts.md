# Accepting model parts

2027-01-01. An exploration, with one small prototype behind a setting that is off at first.

## What happens now

1. An AI's reply (pasted, or written to the database by a Claude session) becomes rows in `ops` with `status: 'proposed'` (`js/features/ai.js`, `apply`; `AI_BUILD.md`, which says a session must never set `accepted`).
2. `app.model()` lays every proposal on top of the accepted model (`js/state/app.js`, `V.withProposals` in `js/core/model.js`). So plans, sections, the 3-D views and the next **Copy for AI** all show a proposal as if it were built.
3. A proposal looks different only while the AI panel is open (a red edge), or everywhere if **Show proposals in red** is on (`js/board/board.js`, `js/features/settings.js`).
4. Accepting is done in one place: AI panel, step 3, **Accept all** or the tick on each row. It makes one new version, fades the lines the parts came from (`built`), and lets **Take back the last accept** undo it.
5. What accepting gives you: a version in the Versions list and for pinned views, faded source lines, lessons that count only accepted parts, and the framing hand, which will not take out a proposal.

## The numbers

- `rewrite/user_report.md` (counts from the 1.7.0 database, 2026-12-24): "Model parts accepted / still proposed: 302 / 504".
- `ai/lessons.md` (1.6.0): "All 504 parts of the model were proposals."
- These are rows in the operations log, not distinct parts: a change or a removal is a row too. I could not read the database from here, so I cannot say how many of the 302 were accepted by a tap and how many were written as accepted by a Claude session asked to "save as v2" (`AI_BUILD.md`, step 4).

## Why so many stay proposed

- Nothing is lost by leaving them. They already show in every view and go to the AI as the model, so the next answer is built on them.
- The step lives in a side panel, away from the drawing, and is easy to forget once the 3-D looks right.
- Since 1.6.0 the red is off unless the panel is open, so most of the time nothing says they wait.
- What accepting gives (a version, faded lines) is quiet.

So leaving a proposal open mostly means "this is fine, I moved on". The log does not know that.

## Options

**A. Keep what I leave (built, off at first).** When you copy or send your sheets again, the proposals you did not turn down are accepted first, as one version. One that no longer builds stays a proposal.
- For: small (one file); it is what the AI already assumes, and what a session does on "save as v2"; turned down stays down; one Undo, or Take back the last accept, brings them back.
- Against: it is not in the drawing itself, it happens at the next round. A part you never looked at is kept. The lines they came from fade when you send, which may surprise.

**B. A mark with the Pencil.** A tick drawn over a proposed part on a sheet accepts it; a cross or scribble turns it down. The mark itself is not kept.
- For: it is part of drawing; one part at a time, where you are looking.
- Against: needs a tick and a cross in `core/reading.js`, finding which part is under a mark on any flat view (only the framing lesson has that today), and care that a real line is never read as a mark. The vision warns: "You don't want every accidental pencil stroke to become a wall." It needs tries on the real iPad.

**C. Trace to keep.** Proposals show light, like pencil layout under ink. Drawing over a part's outline accepts it; what you never trace stays light and can still be accepted.
- For: the closest to drafting, and it makes the look say what is kept.
- Against: the biggest: matching a stroke to a part's edges in each view, and telling tracing from drawing something new beside it.

A light look for open proposals (C's first half, or fading a round once a newer one comes) could go with A or B. The 1.6.0 lesson says a colour that covers everything says nothing, so it should fade only what is older than the newest round.

## Recommendation

Try A for a week: turn on **Keep what I leave** in the AI panel (it is also in Find and the toolchest) and see whether the About count of accepted parts keeps up. If you want accepting in the drawing itself, B is next, with the tick only at first: turning down is rarer, and Undo covers it.

## The prototype

- `js/features/ai.js`: command `ai.keep`, **Keep what I leave**, with help words and a toggle in the AI panel under the proposals. It is kept as `keepLeft` in `vl2.prefs`, through `app.ui.keep`, like the other settings. When it is on, **Copy for AI** and **Send to the database** accept the open proposals first, in one `app.doc.change` ("Keep the proposals"), and the message says so: "Kept 2 proposals as version 3."
- `tests/test_accept_parts.js`: off leaves them; on keeps them as one version and fades their lines; turned down stays down; one that does not build stays proposed; Undo takes it back. `tests/smoke_talk_ai.js` has a step for the toggle (runs in CI).
- Refresh and Paste are left alone: new proposals are not accepted on arrival.

## Questions for the owner

1. When you leave proposals open, is it because they look right and you moved on, or because you are not sure yet?
2. Is "the next copy or send" the right moment to keep them, or the moment the next reply comes in?
3. Should the lines a kept part came from fade then, as they do with Accept?
4. For a Pencil way: a tick on the part (B), or tracing over it (C)?
5. May a session read the operations log (read only) and count proposed rows by round, to see how many were later replaced by a newer round?

## Notes for the brief and lessons

- Brief: "Keep what I leave" (`ai.keep`, pref `keepLeft`, off at first) accepts open proposals when sheets are copied or sent again.
- Lesson: a step that changes nothing you can see gets skipped. Proposals already showed as the model everywhere, so accepting looked like a chore; tie it to a moment the person takes anyway.
