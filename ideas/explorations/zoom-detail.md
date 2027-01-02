# Level of detail by zoom

Exploration, 2027-01-01. Branch `explore-zoom-detail`.

## What you asked for

`vision.md`: "Far away: simplified massing and spatial relationships. Medium distance: walls, openings, floors and major
components. Close up: detailed geometry, dimensions and construction elements." Each vellum sheet also has "a scale".

## What exists today

- **The model is pieces.** `tools/stud_wall.js` and the Lessons use `js/core/wall.js`: every plate, stud, king, jack,
  header, sill and cripple is its own box, with a `role` and an id that names its wall (`w1-stud-3`). A 16 ft wall with
  one window is 23 boxes. `tools/cmu_wall.js` is already coarse: one box for each stretch of block, plus lintels.
- **Plans, sections and elevations** (`js/board/flat.js`) draw every part from `V.views.shapes` (`js/core/views.js`),
  with what the cut passes through filled dark. At any zoom, every stud is drawn.
- **Zoom already changes a few things**, by screen pixels:
  - Kept pictures of a sheet have a `level`: `card` / `preview` / `live` (`board/sizes.js`, `board/lower.js`). It is
    picture quality, not drawing detail: a `card` leaves out the grid words, the label and the overall sizes.
  - A drawn hatch finer than 1.6 screen pixels becomes a flat tone (`core/hatches.js`, `prims`).
  - A call-out bubble fades its detail sheet in as the bubble grows from 80 to 130 pixels (`core/lens.js`).
  - The 3-D view's still is made at 320, 800 or up to 2600 pixels by size (`board/body.js`). It always has every part.
- **The scale while drawing** is known: `o.box.w / o.win.w` is screen pixels for one model inch (`o.px` is the inverse).
  A kept picture is drawn at its own size (320, 800 or 1600 pixels), a close-up at the screen's.
- **Stacks** (`features/stacks.js`) paint the sheets under one through the same painter, so whatever a sheet does, a
  stack does too.
- **The research** (`research/08_cmu_construction/notes.md` §11) says larger scales may show face shells, cells and
  joints of CMU. `planning/cmu/README.md` question 6 asks you the same. `research/07` lists the layers (sheathing,
  gypsum, batt, rigid) and their hatches, but the model has no layers: only framing.

## Ways to do it

1. **Simplify the model before it is drawn (built here, as a trial).** A pure function picks a level from the scale,
   and at far or middle replaces each wall's pieces with a few solid boxes: far, one box round the whole wall; middle,
   boxes round each rough opening (found from its header, jacks and sill). Plans, sections at any angle and cuts then
   treat the masses like any part, so a plan cut through a wall far away shows one dark bar (poché), and at middle
   the bar breaks at the window. Nothing in the saved drawing changes.
2. **Change only the painting.** Keep the pieces, and in `flat.js` fill one outline per wall instead of each piece.
   Less code at first, but cut faces and sections at an angle would need their own geometry, repeating `views.js`.
3. **A wall record.** A wall that knows its length, height, openings and layers, and makes its pieces for each level:
   a mass far away, a poché with openings, then studs, sheathing, gypsum and insulation up close. It is the only way
   to show layers the model does not have today, and the AI would build walls rather than studs. The largest change:
   records, operations, the AI package and the Lessons.
4. **By the sheet's own scale, not the zoom** (goes with any of the above). A sheet said to be 1/4" = 1'-0" is always
   drawn at that level, as on paper, whatever the zoom.

## Cost for speed and memory

Measured in Node on this machine (an iPad will be slower, likely 2 to 4 times), 40 walls of 23 pieces, a plan cut at 4 ft:

| Level | Parts | Outlines | Working out the outlines |
|---|---|---|---|
| Near (today) | 920 | 720 | 24.6 ms |
| Middle | 160 | 120 | 4.1 ms |
| Far | 40 | 40 | 1.4 ms |

Simplifying the 40 walls takes about 2 ms, once for each model and level. The outlines are kept, as today, so the
saving in working out is once per change; the saving in painting (fewer paths to fill and stroke) is on every
repaint of a close-up. Memory: one small extra model and one outline list for each level seen, a few kilobytes;
the kept pictures are the same size as before. The same masses in the 3-D view would cut meshes and edge lines from 23
to 1 to 4 per wall, which is where the iPad would gain most.

## The trial (off until you turn it on)

**Settings → Simpler walls far away.** Kept in `vl2.prefs` as `zoomDetail`, off at first.

- `js/core/detail.js`: `V.detail.level(pixelsPerInch)` gives `far` below 1, `middle` from 1, `near` from 4
  CSS pixels for one model inch. At about 96 pixels to an inch of screen, 1 is 1/8" = 1'-0" and 4 is 1/2" = 1'-0". On
  an iPad a CSS pixel is smaller (about 1/132 in), so these fall at a slightly smaller scale there.
  `V.detail.simplify(model, level, keep)` makes the masses. Tests: `tests/test_detail.js` (7).
- `js/board/flat.js` (`shownOf`), `body.js`, `board.js`: used on plans, sections and elevations only.
- `tests/smoke_detail.js`: off at first, far, close up (runs in CI only; there is no browser here).
- Because kept pictures are made at 320, 800 or 1600 pixels, the level changes in those steps, not at an exact scale.
  That also keeps it from flickering during a pinch.

What it leaves alone, on purpose:

- The 3-D views, DXF files and the hidden-line files: always every piece.
- Walls not made by `core/wall.js` (no `role`), and any turned piece. CMU walls are already masses.
- A wall with a proposed or changed piece in it stays in pieces, so a proposal never disappears into a mass.
- While a part is picked or hidden by hand, everything is drawn in full.
- A wall without its header yet has no opening at middle.

## Recommendation

Keep way 1, and try it on the iPad with a plan of a few walls. If it feels right, give the same masses to the 3-D
view by camera distance next (the larger saving), keeping pieces whenever a part is to be picked. Leave way 3, the wall
record, until you want layers up close; it is the right home for them, but it is a large change. Way 4 is worth
deciding early, because it changes what "level" follows.

## Questions for you

1. Which scales should the levels change at? 1/8" and 1/2" = 1'-0" are guesses.
2. When you say **massing**, do you mean each wall as a solid (what the trial does), or the building as volumes, such as
   rooms and floors as blocks? I would like to use your meaning.
3. At middle distance: a solid dark poché, or two lines with a hatch between?
4. Up close, should the model carry the layers (sheathing, gypsum, insulation), or do those stay on detail sheets as now?
5. Should the level follow the zoom, or the scale you give each sheet, as on paper?
6. The 3-D views too?
7. CMU up close: face shells, cells and joints, or the diagonal hatch at every scale?

## Notes for the brief and lessons

- Brief: a trial of level of detail by zoom is in `js/core/detail.js`, behind Settings → Simpler walls far away
  (`vl2.prefs.zoomDetail`, off). Plans and sections only. Finding: `ideas/explorations/zoom-detail.md`.
- Lesson: simplify the model, not the painting. Replacing pieces with a few boxes before `V.views.shapes` lets every
  view, cut and section handle the simplified parts with no new geometry.
- Lesson: a cache keyed on a model object keeps working when the simplified model is memoised on the model it came
  from (a WeakMap), so the same model and level always give the same object.
