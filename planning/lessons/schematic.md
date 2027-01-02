# Schematic: the lessons

## What it is

```
  LESSON   js/features/lessons.js      choose, set up, panel, progress, copy a question for an AI
           js/tools/frame.js           put a piece in, take it out, tap a part
     |                 |
  RULES    js/core/lessons.js          the assignment and the steps of each lesson (data)
           js/core/wallcheck.js        check(assignment, parts), mistakes(assignment)
           js/core/wall.js             layout, standing, place(assignment, parts, kind, u, z)
     |
  MODEL    the operation log (vl2_ops). A piece put in is an accepted 'add' by 'user'; taken out, a 'delete'
     |
  VIEWS    3-D view   + features/inspect.js: tap a part, highlight, hide
           elevation  the drawing, the rough opening dashed, tap to place
           section    through the window, follows the model
```

## The loop

choose a lesson -> a new project is made -> do a step -> the rules look at the model -> the panel says what is
right and why -> next step -> done, kept on this device (`vl2.` prefs).

## Contract for the builders

Foundation (done, the lead's): `core/wall.js`, `core/wallcheck.js`, `tests/test_wall.js`. Ask the lead to change them.
The rules of `schematic.md` (Rules for the code) hold: layers, sizes, `app.doc.change`, `V.command` / `V.tool` with help words.

**Shared names**

| Name | Meaning |
|---|---|
| `app.session.get().part` | id of the part picked in any view, or null. Set with `app.session.set({ part })` |
| `app.session.get().hiddenParts` | array of part ids not shown (view only, never saved) |
| `sheet.lesson` | `{ id: 'meet'\|'frame'\|'find', round }` on the lesson's elevation sheet; saved with the sheet |
| `V.lessons` | `core/lessons.js`: `ASSIGNMENT`, `LIST` |

`ASSIGNMENT = { id: 'w1', length: 96, height: 97.125, depth: 3.5, oc: 16, header: 7.25,
openings: [{ from: 30, width: 36, sill: 44.5, head: 82.5 }] }`. Model: x = u - 48, y = 0, z up.

**Builder E1, inspect.** Owns `js/features/inspect.js`, `css/inspect.css`, and what it must touch in `js/board/`.
Tap a part in a 3-D view: it is highlighted in 3-D and on the drawings, and its name, stock and size show.
Commands: hide the picked part, show all. A tap that turns the view picks nothing. A hidden part is hidden in 3-D
and on the drawings. Sets and reads only the two session fields above. Works on any model, lesson or not.

**Builder E2, lessons.** Owns `js/core/lessons.js`, `js/features/lessons.js`, `js/tools/frame.js`, `css/lessons.css`,
and may add icons in `js/ui/icons.js`. A panel "Lessons" on the strip. Starting one makes a new project (never
touches the person's own work) with an elevation, a 3-D view and a section through the window. In lesson 2 a tray
of the six pieces; a tap on the elevation calls `V.wall.place`; `why` is shown as a toast; a placed piece can be
taken out (only pieces the student put in). The checklist is `V.wallcheck.check`. Lesson 1 and 3 read
`session.part`. A tool sets `session.part` on a tap on the elevation, so E2 does not wait for E1.
"Copy question for AI" copies the assignment, the parts and the failing rules as text.

**Checker.** Owns `tests/smoke_lessons.js`. Runs every scenario of `14_lessons.feature` in the real page, on PC and
iPad sizes, tries to break it, and reports. Fixes nothing without telling the lead.

Script and style tags: each builder only inside its own marked block in `index.html`. No commits, no database.
