# Build a Wall: inspection and proposal

2026-12-25. A proposal only: no app code has changed. It answers the six points of the "first task" for a construction-learning game inside Drawing on Vellum.

## Before anything: two things to decide

- **This changes a recorded decision.** On 2026-12-22 it was "small inventions, not architecture" (`decisions.md`). A game that teaches architecture reverses that. It can, but it should be said. (Said on 2027-01-02, convo v1.3: the game stays here, and teaching construction is part of Vellum now.)
- **It competes with the 2.1.0 aim** of tightening the critical features so other people can try the app (`convo/convo v1.2.md`).

## 1. What is already there

| Need | What exists | Where |
|---|---|---|
| One model as the source of truth | A log of operations: proposed, accepted, rejected, with versions. The model is replayed from it | `js/core/model.js`, table `vl2_ops` |
| Components with sizes | A `box` part with `center`, `size`, `turn`, `name`, `color`. Lumber is a box | `js/core/model.js` |
| A wall with a window | Plates, studs on centre, king and jack studs, header, rough sill, cripples | `tools/stud_wall.js` |
| 3-D view | three.js r160: turn, slide, zoom, cut height, versions, pin | `js/board/solid.js`, `orbit.js`, `features/view3d.js` |
| Plan, elevation, section from the model | Drawn live, with cut faces and overall sizes | `js/core/views.js`, `js/board/flat.js` |
| Section by drawing a line | The line and its sheet follow each other | `js/features/sections.js` |
| Compare and mark up | Trace over a sheet, pinned versions, red pencil | `features/stacks.js`, `view3d.js`, `tools/` |
| Working with an AI | Copy for AI, paste the reply, accept or turn down each part | `js/features/ai.js`, `core/ask.js` |
| Trying it without an account | Everything stays on the device | `js/data/` |
| CAD export | DXF, GLB, JSON | `board/export3d.js`, `core/dxf.js` |
| Wood background | Actual sizes, framing, layers (checked only against search results) | `research/07_wood_construction` |

A generated 8' wall with a window was run through `tools/look.js`: the 3-D view, a cut view and two sections drew with no page errors.

## What is missing

1. **Nothing can be picked in 3-D.** No tap on a part, no highlight, no hide, no placing.
2. **A part does not know what it is.** Only a name. No role (king stud, header), no lumber size, no relations.
3. **Ids are by position.** `stud_wall.js` numbers parts in the order made. Moving the window 10" gave 9 of 18 kept ids a different role.
4. **No construction rules.** The only check is `floating()`: is a part held up by anything.
5. **No lessons, missions or progress.**
6. **No AI inside the app.** It is copy and paste.
7. **No part labels, leaders or hatches made from the model.** Those are drawn by hand.

## 2. The 3-D viewport

It is there. Do not add another. Add one thing to `board/solid.js`: a ray from a tap to the part it hits (`pointers.js` already tells a tap from a turn).

For placing, do not build drag handles. The student picks a piece from a short tray and taps the wall. The tap gives a distance along the wall and a height; the rules snap it (on the plate, against the next stud, on the jacks). The same tap works on the front elevation, which is easier with a finger.

## 3. The shared data model

Keep the operation log. Add fields to the `add` operation; the replay already keeps fields it does not know, and `vl2_ops.op` is `jsonb`, so **no database change**.

```json
{ "op": "add", "id": "w1-king-left", "shape": "box", "name": "king stud",
  "role": "king", "opening": "w1-win", "stock": "2x4",
  "center": [-19.5, 0, 48.75], "size": [1.5, 3.5, 92.625] }
```

- Ids come from the role, or from a counter that is never reused, not from the order of a list.
- The wall (length, height, window) is the assignment's own data, not a part.
- Relations such as "header bears on jacks" are **worked out from the geometry** each time, not stored. Stored relations go stale.
- A student's piece is an accepted operation with `author: 'user'`, so Undo and versions work.

## 4. From 3-D to elevations and sections

Done already: `views.shapes(model, sheet)` outlines every part and cuts it where the sheet cuts. For the mission, add only labels by `role` on the two mission sheets. A stud wall is all boxes, so no geometry kernel is needed.

## 5. Smallest sequence

**First slice: "Frame the window."** Plates and common studs already stand. The student adds king studs, jacks, header, rough sill and cripples. A checklist says what is right and why. The front elevation and a section beside it change as each piece goes in.

| Step | What | New or changed | Done when |
|---|---|---|---|
| 1 | Tap a part in 3-D: highlight, name, size | `board/solid.js`, `features/inspect.js` | Useful on any model, game or not |
| 2 | Wall layout moved into the app, with roles and stable ids | `core/wall.js`; `tools/stud_wall.js` calls it | One layout, not two |
| 3 | Wall rules, each with one plain sentence | `core/wallcheck.js`, `tests/test_wallcheck.js` | A correct wall passes; each removed piece fails its own rule |
| 4 | The mission: tray, tap to place, checklist, two sheets laid out | `features/mission.js`, `css/mission.css` | The first slice can be finished on an iPad |
| 5 | "Find the mistake": a right wall beside one with one piece wrong; tap it | the mission | Uses steps 1 to 3 |
| 6 | Progress on the device (`vl2.` keys), a second assignment | the mission | |

The rules check the wall, not one memorised answer: any layout that meets them passes.

**AI, in order:** first, hints written beside each rule. Next, the existing Copy for AI with the assignment added. A live tutor comes last: it needs a server function holding a secret key, spending limits, and a decision about who the students are.

## 6. Risks and limits

- **Teaching something wrong.** Header size, nailing and spacing depend on code, loads and climate. The assignment states its header size; the app says it is not designed. Someone qualified should read the rules and the cards before students do.
- **Connections** (nails, straps) are not modelled. Teach them as words and pictures first.
- **Students cannot sign in.** Every `vl2_` table is for the owner only. Progress stays on one device. Accounts for students would be a new design, with privacy duties, more so for minors.
- **Phones** have no drawing tools under 600 px. The mission is for iPad and desktop.
- **Not to be duplicated:** `model.js` (no second building model), `views.js` (no second drawing generator), `stud_wall.js` (move it, do not copy it), `ai.js` and the accept step, the command and tool registry.

## Questions

1. Is this a turn toward architecture, or one example mission inside an app that stays general?
2. Who are the first students, and on what device?
3. Is "Frame the window" the right first slice, or do you want to place every stud yourself?
4. 2x4 or 2x6 wall, and which header should the assignment state?
