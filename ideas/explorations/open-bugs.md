# The two open bugs (2027-01-01)

## 1. A print set with no pages, as the sheet in use

**What it was.** A print set can have no pages (a PDF that gave none, or bad data). When such a set was the sheet in use, the bar at the bottom asked **Scale of the page** for its choices, and that read the scale of a page that is not there, so it threw. **Trace**, **Pull**, **Snip**, drawing on the set and turning a page all did the same one step later: each took the page that is up and read its id.

**How it was fixed.** `features/prints.js` now asks whether the set has a page that is up (`paged`) before it offers anything that needs one: Trace, Snip, Pull and Scale are hidden on a set with no pages, and Page before, Next page and Go to a page were already hidden (they need two pages). Every path that reads the page also checks for it and does nothing when there is none: turning, tracing (gives null), scaling, pulling, snipping, the snip box, and drawing on the set (the lines go on the set itself). `board/pages.js` `turn()` gives nothing to turn on a set with no pages.

**Tests.** `tests/test_prints_empty.js` stands up `features/prints.js` in node with a small stand-in for the app: every `when` and option of the print commands answers on an empty set, running each throws nothing and changes nothing, and a set of one page still offers Trace, Snip, Pull and Scale. Three of its four tests failed before the fix. `tests/smoke_prints_more.js` now also makes the empty set the sheet in use in the page (runs in CI).

## 2. Stone and gravel slow on an area of thousands of corners

**What it was.** A pattern is cut to its area one piece at a time: every stone, curl, dot or short line asked "what part of me is inside?", and each question went over every edge of the area. Stone and gravel ask that thousands of times, so the time grew with (pieces × corners). On a wavy area of 5,000 corners: stone 1.7 to 1.9 s, gravel 8.7 to 9.9 s, loose fill 19.5 s, concrete 4.4 s. The pattern was already kept once worked out (`prims` keeps it by item), so it was slow once per change, not every frame: but once was enough to hang the page.

**How it was fixed.** `G.prepare(poly)` in `core/geometry.js` makes an area ready once: its edges are kept in a grid (about the square root of the corners on each side) and in bands across. "Is this point inside" then looks only at the edges in its band, and "which part of this short run is inside" only at the edges in the grid squares the run crosses, plus whether its first point is inside. Long runs, and a run that starts on an edge, still go through the old `spans()` over every edge, so they are cut exactly as before. `core/hatches.js` prepares the area once in `fill()` and its pen (`line`, `spot`, concrete's stones) asks the prepared area.

**Times** on the same 5,000 corners after: stone about 35 to 95 ms, gravel 100 to 250 ms, loose fill about 230 ms, concrete about 110 ms.

**Same output.** `tests/test_hatches_big.js` cuts every pattern at 0 and 30 degrees on an L and on an area of 300 corners both ways (the old way by putting the old cut in place of `G.prepare`) and checks they are identical; checks `prepare` against `inside()` and `clipRun()` on 5,000 random runs on a quarter-inch grid, where many points fall on corners and edges; and checks stone and gravel on 5,000 corners take under 3 s together (they took about 10.6 s before) and come out the same each time.

## Notes for the brief and lessons

- A print set can have no pages. Anything that reads `S.pageOf(set)` must check for null; hide commands that need a page with `when`, not just guard the run, because the bar calls `options(app)` while painting and `commands.can` only guards `when`.
- `features/prints.js` can be tested in node: set `globalThis.window = globalThis`, require core/records, core/numbers, core/sheets, board/pages and state/commands, then the feature; a small stand-in app (`tests/test_prints_empty.js`) is enough.
- Cutting a pattern to an area: use `G.prepare(poly)` when many small pieces are cut to one area. It gives the same answers as `G.inside` and `G.clipRun`, in time that does not grow with the corners. A run that starts exactly on an edge is left to the old way, because the two ways of counting crossings can disagree there.
- To compare a faster path with the old one, swap the old one in for a moment (`G.prepare = slow`) and check the output is deeply equal, on shapes with exact corners (an L, a grid), not only smooth ones: the L is what showed that the start on an edge needed the old way.
