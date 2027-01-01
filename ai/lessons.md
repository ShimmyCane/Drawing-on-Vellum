# Drawing on Vellum: lessons

## 2026-12-22
- **A long brief is not the purpose.** The brief read as architecture; the owner wanted invention and a way to test together. Ask what the first session with it will look like, before building on the examples in a brief.
- **A spoken definition needs a sentence that names the sheet.** "This is a plan" defines; "the plan is to add a perch" must not. Test the false phrases as well as the true ones.
- **A stand-in database should refuse unknown columns**, so the browser test catches drift from the migration.
- **A local copy must not push before it has compared.** A second device with an empty board would have overwritten the work.
- **Empty a timer's queue safely.** Switching boards emptied a queue a timeout was still waiting to read. The browser test's zero-errors check caught it.
- **A security test needs a control.** Run it once against an open policy and see it report the leak; a wrong stand-in for the sign-in function otherwise looks like a fault in the script.
- **Parallel agents on one page:** give each a worktree and its own new file, and say which parts of the shared file it may touch. Two conflicts resolved in minutes; then test the features together, which neither agent could.
- **Look at the drawing, not its measurements.** The first skate was built from stroke sizes and boxes, and missed the wide ears, the curled blade and the zigzag support. Drawing the strokes as a picture showed all three.
- **A detail sketch needs a place before a meaning.** A W between two lines was read as two blades. Checked against the front view (one stem, one blade), it fits between the sole and the blade as the support.
- **Test two features on one object, not only side by side.** Every suite passed after merging maximize and versions, but the version buttons were missing on a maximized view. The real model showed it.
- **A new version is a delete and an add in one revision.** The old version stays in the log and can be pinned.
- **A window that refits itself needs an "I placed this" mark.** The model growing would have moved a drawing the owner had just placed; `rect.hand` stops it, and a whole stack shares it.
- **Check an exported file with someone else's reader.** Our own test can only confirm our own idea of the format. ezdxf and trimesh read the real skate at the same size in inches.
- **A new kind of item changes old defaults.** Letting 3-D views be overlaid put one first in the "lay over" list; the older overlay test caught it.
- **Read the notes again just before merging.** Two more had come in while the first seven were being built, and one changed how a feature just built should behave.
- **Move the model under the drawing by re-reading the drawing.** An offset stored beside the strokes would make every size and touched part wrong for the AI. Giving the strokes new inches keeps one truth.

## 2026-12-22 (1.1.0)
- **Chain the privacy scan to the commit with `&&`.** Run as separate lines, the scan said BLOCK and the commit went ahead. It had not been pushed, so it was redone.
- **One written contract before parallel builders.** The record's shape, the function names and who may touch which file, in one page. Three builders then worked in one folder without a conflict.
- **A list copied before an upload is stale after it.** Writing it back undid whatever moved, came or went meanwhile. Change one item by its id instead.
- **An old version that shares the data limits the new one.** Test both ways: the new field survives a visit to the old page, and a sheet made there opens in the new one.
- **Sketch an idea so that it answers a touch.** A rain sketch that really runs showed that a drip groove alone still leaks 22% under the frame; the upturn stops it. A picture would have hidden that.
- **Write the unit in the contract, then test one builder's number against the other's.** The library said a detail was 10 inches wide and the sheet made it 40: one builder multiplied real inches by the scale, and its own test expected the mistake.
- **Test a dialog inside the real page.** Two windows used a `<header>` element and picked up the page's fixed header. Each had passed in a page of its own.

## 2026-12-23 (1.1.0, the picks)
- **Time the frame, not the script.** The page reported 0.6 ms a paint while each frame took 40 ms on a sharp screen: canvas work is done after the script returns. Read one pixel back to time it, at `deviceScaleFactor` 2, against the version before.
- **What does not change should be a picture.** Enlarged patterns and gradients over the whole screen cost 25 ms a frame; the same table kept as a picture costs 2.
- **An old test that fails may be the first to see it.** "Two strokes within 5 seconds" failed because drawing had become slow. Raising the 5 seconds would have hidden it.
- **Moving an origin moves everything measured from it.** Defining a sheet moved its lines and left its photos. Put all that is measured from the origin in one function.
- **Two answers need two rules.** For water a small gap is a hole; for telling inside from outside it must be closed. One grid for both gave wrong answers for one or the other.
- **No figure, no answer.** Two boards had no stiffness worth trusting, so they are listed and disabled, not guessed.
- **Check that things overlap, not that one is lower than another.** A layout check that assumed the gear sits at the foot of the page failed when it moved up a row, with nothing touching.

## 2026-12-23 (1.3.0, animation on the board)
- **Look for a request that was not in the notes.** He had asked for the animation in the panel before; it was in no note and was missed. When he says "I had requested", write the request in the convo at once.
- **Do not offer everything because it is possible.** Any drawing can be a path, so all were listed, and the list made no sense. Let the person mark the few that are meant for it.
- **Two kinds of delivery.** Drawings go to the database and show at once; code needs a merge. Say which part is where.
- **Play each example, not only the sample.** The birds and pedals never played in the two examples: their models are version 0 and the loop began at 1.
- **A class name is shared by the whole page.** `small` on the panel picked up a page rule and moved it 6 px. Measure a placed panel against its frame.

## 2026-12-23 (1.4.0, numbers, stacks, tools)
- **When a label can be edited, stop building ids from it.** The page named a sheet `<project>-<letter>`, and so did the tool that saves an AI's reply. After renumbering it would have marked another sheet. Look sheets up by number.
- **One more button can push a toolbar off a phone.** Three layouts failed before a tab above the rows worked. Run the layout checks at phone width for every added control.
- **Measure what the tools cover before fitting full screen.** A second row of tools lay over the 3-D view's own buttons. Fit the drawing above the rows' real height.

## 2026-12-23 (1.5.0, CAD tools and lenses)
- **Look at his data before designing.** One read showed he had already drawn a detail in place inside its bubble. That settled what a lens does.
- **A bar at the bottom covers the drawing.** A tap meant for the sheet hit **Done**. The CAD bar went to the top.
- **With a selection, a style change is for the selection only.** It had changed the pen too, and later lines came out green.
- **A bubble on a section is crossed by its lines.** Filling the closed area round a tap found half of it. Look for the drawn loop first.
- **What is hidden must not be erased.** A lens covers lines; the eraser now leaves them alone.
- **`node --check` does not catch a clashing name** used before it is made. Only the browser test did ("Cannot access before initialization").

## 2026-12-23 (1.5.0, shield, tutorial, shortcuts)
- **A tool that lies on the paper also catches the other hand's gesture.** A rub that began on the shield's metal dragged the plate. Ask the pointer type: the Pencil rubs, a finger moves.
- **Save a setting at once.** A 300 ms delayed save lost a changed shortcut on a quick reload.
- **Help text is a list, not scattered attributes.** One `TIPS` table finds what is showing, and a test catches an id that no longer exists.
- **A test that looks only at the page misses covering.** The "turn off" pill sat over the side panel on a phone; a screenshot showed it.

- **Nine older browser tests keep their own stand-in database.** A new table must be added to each, and they now read every numbered SQL script.

## 2026-12-24 (1.6.0, cuts and sections)
- **"It is red" meant "not accepted yet".** All 504 parts of the model were proposals. Read the data before changing colours. A status colour that covers everything says nothing; make it a switch.
- **Look at the real model, not a sample.** A wide ground slab made view depth start far out from the walls. No made-up shed would have shown it.
- **Every part is convex, so a cut is short.** Clip the points, join the pairs that cross the plane, take the hull. A ring is the one exception.
- **A filled cut in 3-D needs no new geometry.** Clip with a plane and paint the inside faces flat and dark.
- **One function for "which way does this sheet look".** Painting, hit tests and the AI's reading all take `viewOf(sheet)`, so a turned-round elevation is right everywhere.
- **Script the steps done every time:** version and tint, all tests, pictures of a model, walls from a few numbers.

## 2026-12-24 (tracing a detail from a picture)
- **Scale from a known height first.** Measure the course pitch in the picture's pixels, then place the picture and every point from that one number. A second known width checks it.
- **Render with the app's own painter before saving.** Loading `cad.js`, `detail.js` and `paint.js` into a blank Playwright page shows exactly what the sheet will draw.

## 2026-12-24 (tracing six details and a building section)
- **Read the scale from the picture, not the paper.** The picture's own dimensions (60'-0", a CMU course height, a 1/4"=1'-0" bar) fix the inches. Check two of them: a sum that disagrees means the drawing's numbers are wrong, not the trace.
- **Trace in the units the sheet keeps.** Sheet units are inches. Mapping picture pixels to real inches with one linear factor, then drawing, avoids a second rescale later.
- **A dimension reads its length from its endpoints.** Put the endpoints on the drawn lines and the text follows. A printed value that doesn't match the lines shows up as a difference, not a typo.
- **Text height is in sheet inches.** A 0.8" height on a 1,060" sheet is 1 px: check the render at the size it will be seen. Dimension text needs about 8" there.
- **Keep the user's own measurements.** A scale line already on a sheet is the anchor; new strokes go beside it, never over it.
- **Back up before every write, and write against `updated_at`.** Every save in this session read the row first and sent the old timestamp, so a change made elsewhere would have been refused, not overwritten.
- **A test render is not the app.** Renders use the app's painter, not the page. Say so, and ask the owner to check the sheet on the iPad.

## 2026-12-24 (1.7.0, PDF print sets)
- **Make the window follow from the page.** A print's window is worked out from the page and its scale, never stored by hand, so trace on any page stays put through flipping and resizing.
- **Hide by rule, in one place.** Traces of other pages are filtered in the list of shown sheets, so painting, touch, stacks and the Sheets panel all agree.
- **Draw on the solid thing and get the trace.** Asking for a button press first would lose the first line.
- **Turn off script evaluation in pdf.js 3.11** (CVE-2024-4367).
- **A snip is a one-page set.** It then gets trace, scale, saving, deleting and light drawing for free.
- **Three picture sizes, chosen by screen pixels.** Draw prints straight from the decoded picture, with no canvas cache. 123 prints painted in about 9 ms in headless Chromium (not measured on an iPad).
- **Read a big PDF through `PDFDataRangeTransport`** over `file.slice`, not one `arrayBuffer()`.

## 2026-12-24 (planning the 2.1.0 rewrite)
- **Archive the version that is live, unchanged.** Bumping the live page just to link to its archive would make the archive a copy of something else.
- **Check that an archive stands alone.** The test fails if the frozen page asks for any file outside its folder.
- **Count before redesigning.** Notes stop at 1.4.0, so counts of saved sheets, text and hatches showed what the drawings need. Say which counts come from Claude's own tracing.

## 2026-12-24 (building 2.1.0 with four builders)
- **Write the contract and the shared core before starting agents.** Records, one way to change them and the command list were done and tested first; the four then built at once in one folder with no merge.
- **One owner for each file, one marked block each in `index.html`.** No two agents wrote the same file.
- **Ask each agent to put a rough working version in place first.** The others could then test on the real page instead of on stand-ins.
- **Let agents message each other.** Passing every request through the lead cost turns until they had each other's addresses.
- **Make the stand-in database as strict as the real one.** Checking `not null` as well as column names caught that a deleted record would have been refused.
- **One entry for each command** gives the button, key, help, search and usage count together.
- **One row for each line** in place of one row for a sheet: two devices can draw on one sheet, and no sheet's save grows with its age.
- **A usage limit can stop all agents at once.** Commit a snapshot, set a wake-up, resume them by message; they keep their context.
- **Check unreviewed agent work before committing it:** outside addresses, network calls, private names, files outside the project.
- **Look at the owner's real work in the old and new version side by side** (a private copy, never committed). Counts and boxes all matched, yet words were 40% too large, capitals were lost and square corners were rounded. Only the pictures showed it.
- **"Closed while busy" needs its own test.** Work in progress (a line half drawn, a recording, a large save on its way to the device) was lost when the page closed or another project opened. A `leaving` event, told while the old project is still open, gave every part one place to finish.
- **Let a checker try to lose work before anything else,** and report each finding at once instead of at the end.
- **Two devices and a deletion:** send the deletion of a container (sheet, project) after what was in it. Whoever sees it gone then knows that anything left is new work, and can bring it back.
- **Fixed ids on example data mix two people's projects** once both sign in. Give each look at an example its own id.
- **A test that fails now and then is telling the truth about something.** One passed only because it landed in the middle of another save.

## 2026-12-25 (Build a Wall, inspection)
- **A script's part ids are not identities.** `stud_wall.js` numbers parts in order, so moving a window gives old ids new roles. Anything that remembers a part (a lesson, a check, a note) needs ids from the part's role.

## Graduation to its own repo (2026-12-25)
- The 1.7.0 archive and the 0.12.0 copy stayed in the Index history, but the docs still pointed at them. A first search of the plain folder name missed the `../v1.7.0/` links and a command path in `AI_BUILD.md`; the second search also covered the URL-encoded and relative forms.
- The Pages address is case-sensitive. The repo was created in lowercase, GitHub's name is `Drawing-on-Vellum`, and `https://shimmycane.github.io/Drawing-on-Vellum/` answers 200 while the lowercase one answers 404. Every link and registry row uses the GitHub casing.
- The 15 `app_table_registry` rows for this app now name `ShimmyCane/Drawing-on-Vellum`; `app_table_unregistered` shows no `vl` table left.
- The settings group "Other versions and ideas" is now "Ideas", with the ideas link only.
- The lifted-stack test failed once in a full run: a 100 ms wait after a drag let the tap land before the layers settled. It now waits 600 ms, and the full suite (40 browser tests) passes.

## 2026-12-25 (lessons built)
- **Proposals are not the student's work.** `app.model()` lays AI proposals on top; anything that grades must replay accepted entries only.
- **A tap target is the drawn size.** A 1.5" stud is 2 to 4 px on screen; snap generously or draw larger.

## 2026-12-28 (V2 elevation traces, written straight to the database)
- **Check the bottom line first.** Three trace sheets were written with no `opacity` and no `paper`. The app draws a sheet with no opacity as solid paper, so it hid the base sheet. The fault was in the rows, not the drawing code. Check a new record against what the app's own code writes (`lay` gives 0.35 by default) before showing it.
- **A lift and a drop reset the sheet to the app's defaults.** Opacity went to 0.35 and the paper became trace on all three. A fix that depends on a lift and drop is not a fix. Test a value survives a reload and a lift.
- **Writing rows to the database skips the app's checks.** `app.doc.change()` keeps the record shape, the sheet numbers and the stacks valid. Direct SQL worked here only because the shape was copied from a live row. Next time, read one live row of each kind first, and write through the app or a checked script.
- **A material is a set of values, not a name.** Vellum at 25% see-through is opacity 0.75; mylar at 50% is 0.5. Trace as multiply is not in the app yet: trace paper at partial opacity only approximates it. Say which part is missing, rather than calling it done.
- **Check a placement against the page.** Mapping the East elevation's levels to sheet inches (36 by 24, v down) and drawing the traces on the A3.2 render showed the placement at once. A tap target or a wrong offset is easier to see on the picture than in the numbers.
- **Design lessons from the elevation review.** A section's cabinets and fridge sat inside the East elevation, the level dimensions (10', 8'-1 1/4", 8') did not agree with the grade labels, and the roof overlapped the second-floor band. A drawing that mixes a section into an elevation should be split, and its heights checked against the levels before any sketch is laid over it.

## 2026-12-28 (share links)
- A storage policy that lets a visitor read a file also lets them **list** the folder, so secret file names are no secret. Keep the bucket private and have a function hand out a short signed address.
- A copy made for someone else outlives the project it came from: deleting a project has to revoke its links.
- `tests/smoke_sheet_eye.js` fails on the branch without any change of this day; not looked into.

## 2026-12-28 (About a project)
- A browser gives neither the computer's name nor its own IP address. Let the person name the device, and read the address in the database from the request headers.

## 2026-12-28 (V2.2.1 to V2.2.9: links, panels, layouts, the drafting table)
- **"Not in this repo" is not "not available".** The 1.7.0 table was put off more than once because its code is elsewhere. `schematic.md` already said where: the ShimmyCane/Index history. A read-only clone of the last 1.7.0 commit gave the drawings of the tools and the table's measures, ready to port.
- **Port the look, keep the new behavior.** The new app already had every tool. Only the table, the pictures and the taps were carried over, and each tap runs an existing command, so no tool exists twice.
- **A change of tool repaints only the upper canvas.** Anything on the table that shows which tool is held must call `app.board.redraw()`.
- **The panel redraws a frame after a change.** `smoke_sheet_eye` failed most runs because it read the Sheets list at once; the button was right all along. A browser test must wait for the words, not read them once. Measuring the failure on main first (7 of 8) showed it was not the new work.
- **Two files are full.** `js/board/pointers.js` (399 lines) and `js/data/data.js` (about 398) are at the 400-line limit. Split before adding to either.
- **Agents working side by side all write `ai/brief.md`.** Expect a conflict there and keep both sides.
- **A new SQL file must be named in `tests/page.js`,** or the stand-in database does not know the table.
- **Built and tested is not tried.** Share link Update has not been run against the live database, and the drafting table has not been tried on an iPad or with a Pencil.
- **A command's `when` must look at what it was asked to act on.** The eyes passed a sheet id, but Show and Hide checked the sheet in use, so a tap on another sheet's eye did nothing and said nothing. `when(app, arg)` now gets the id too. A test that only used one sheet did not see it.

## 2026-12-31 (a model from a plan and two elevations)
- **Long elevations may be drawn turned, laid over the plan with the floor toward the room.** Check by lining an opening up with the same thing on the plan before building.
- **Many thin repeated parts (ceiling blades) want one part each.** A box with `wave` draws a whole bent blade; 130 slats made of short boxes would have been over a thousand rows.

## 2026-12-31 (textures, ceiling blades, cameras, 2.2.12 to 2.2.14)
- **A look belongs in the app's own viewer.** A separate 3-D page was turned down: textures were wanted in the app, with a switch to turn them off.
- **Judge a render with the app's own renderer, from eye level.** A quick preview without edge lines made 130 blades look like a flat ceiling; the app's viewer showed them. A view from outside or from above says little about a room.
- **Say how you read a loose request.** "Entrances height patterns" was taken to mean taller doorways. Build the most likely reading, then name it and ask.
- **Give agents working side by side a shared core first.** The camera rules (`core/camera.js` and its test) were written and committed, then one agent took the view and one the plan, each with its own list of files. Nothing collided. Run the whole test set again once both are in.
- **`game/index.html` loads board files without the rest of the app.** A board file that calls a new `V.*` part must check that it is there.
- **The version is bumped by the workflow on merge.** Do not bump it by hand.
- **Built and tested is not tried.** The camera has not been used on a real iPad, and nothing limits how far its picture slides up or down.

## 2027-01-01 (cleanup: bugs, speed, tests, rules load first)
- **Read first, then build.** Three read-only reviewers (speed and memory, edge cases, structure) ran before any builder. Their findings became four builders' lists, each with its own files and worktree; the merges had no conflict.
- **Probe an edge case before calling it a bug.** Each of the 12 was shown by a small script first. Two that looked wrong (a ring of sheets in the tree, a listener removing itself) were fine.
- **A cache that counts keys beats one that reads records.** The save light counted what waits by reading every waiting record; signed out, nothing is ever sent, so each stroke read the device's whole history. Counting keys gives the same number in about a thousandth of the time.
- **Ask whether something changed before working it out again.** `app.model()` rebuilt its key from every operation on every paint; it now looks at `doc.version()` first.
- **One listener that throws must not silence the others.** Saving listens for 'change'; an error in an earlier listener meant a change was on the Undo list and never saved.
- **A step after Undo is a new step.** Join keys are per record, so a drag after an Undo could fold into a step made before it.
- **Load the rules before anything else.** `geometry.js` loaded after the board, so three rule files kept their own copies of its helpers. `tests/test_loads.js` now loads every script in page order in node and pins the order commands, tools and features register in, which decides who gets a touch first.
- **No browser here? Run the page tests on GitHub.** `.github/workflows/tests.yml` runs every test, the browser ones in headless Chromium, on each pull request. The first run passed 75 of 76; the pictures test failed once and passed on the next run, and the log did not say why. A browser test now prints the errors it saw, so the next failure names its cause.
- **One canvas budget for the whole page.** The picture caches were sized one by one and could add up past the 384 MB an iPad allows for all canvases. `core/budget.js` splits one figure among them, counts close-ups, and frees a canvas when it is dropped, except pictures handed to the Sheets panel and Find.
- **A change begun inside another is part of it.** Nothing nests today; if something does, it is one Undo step under the outer name and a failed action leaves nothing behind.
- Still not measured: a frame while panning a sheet in use, on a real iPad.
- **Pace saving by size.** On a big project the quiet pause before a save grows by a second for each 500 records waiting, up to 10 s, and a save still goes within a minute of the first change.
- **More tests found more than the audit did.** Five test builders (pencil input, sheets and the model, saving and Undo, bad and huge data, coverage) added about 170 cases and fixed about 30 bugs, among them: a finger landing mid-line left the line half drawn; lifting one of three pinching fingers made the table jump; Undo put back whole records, undoing a later fold; a clock set back stopped pulls; a 50,000-point line ran DXF and hatches out of stack; one 100,000-letter word took 9 s to wrap. `tools/test_all.sh --coverage` now shows which lines any test reaches.
- Still open: making an empty print set the sheet in use throws in `features/prints.js`; textured hatches are slow past a few thousand corners.
