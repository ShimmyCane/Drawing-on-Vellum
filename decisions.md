# Drawing on Vellum: decisions and lessons

The decision record. Each decision has its date and where it was made: a convo round (the owner's words are in `convo/`, listed in `convo/README.md`) or a request in the chat. How the app is built is in `schematic.md`; the owner's brief is `vision.md`. Add to this file after meaningful work: a new decision under its date, a lesson under its topic.

## Decisions

### 2026-12-22: what it is (convo v0.1 to v0.5)
- **A test bench for inventing together**, not the AI doing it all. Numbered sheets (A, B, C…, or A1, A1.1), each defined by what the owner says ("this is a plan"). An AI proposes parts for one 3-D model; the owner accepts. (v0.2)
- **Small inventions, not architecture** (v0.2). Changed on 2027-01-02: teaching construction is now part of Vellum (v1.3).
- Objects in the database, free drawing on top; a stroke stays a sketch until recognised. (v0.2)
- iPad and Apple Pencil first. Plain HTML and JavaScript, Supabase; a CAD kernel only when curves or booleans need it. (v0.2)
- An AI builds the model in the background; a Refresh button brings it in. (v0.2)
- Start clean: no existing drawings on the board. (v0.2)
- Each project saves to and loads from the database. (v0.3)
- A Miro-like endless roll: any number of sheets and views, overlaid, staggered or folded to their names. Delete and archive; sheets lock together at one scale. (v0.3)
- 3-D versions with pins and Refresh; maximize a sheet. (v0.4)
- The database is updated at least once a minute while working; the model under a drawing is off until asked for; the grid only sets the grid. (v0.5)

### 2026-12-23: the table, the tools, the CAD shelf (convo v0.6 to v1.0)
- The back of a sheet is for **shading only**, so lines cannot be harmed. (v0.7)
- Tests are a film laid over the drawing. No "will it tip"; wind and earthquake later. (v0.7) Rain and sag were left in 1.7.0 on 2026-12-24 (v1.2).
- Do not offer every drawing as an animation path: only special **skating track** sheets. (v0.8) Kept on 2027-01-02 (v1.3), though the animation itself stayed in 1.7.0.
- Keep it simple: the kind of drawing is helpful but stays off the title. Numbers organise the sheets into vertical stacks ("show me the A stack"). (v0.9)
- The CAD tool set (select, group, copy and paste, colours, weights, words, dimensions, hatches), without history or animation. (v0.9, v1.0)
- A detail drawn in place inside its bubble is the main case for a lens. (v1.0)
- Only the everyday tools on the bar, the rest in the toolbox; the erasing shield is a plate he lays down and turns; a tutorial mode; shortcut profiles. (v1.0)
- **Database edits need no approval** (said 2026-12-23). Still additive by habit, tested rolled back first, and said plainly afterwards. (v1.0)

### 2026-12-24: 1.7.0 and the rewrite (convo v1.1, v1.2, and the chat)
- Scripts where possible, and construction folders for wood and CMU to fill in together (`research/07_*`, `research/08_*`, `planning/wood`, `planning/cmu`). (chat)
- **The app stays light.** (chat, with the PDF print sets)
- 1.7.0 is archived complete in the ShimmyCane/Index history; the next build is 2.1.0 (the owner's number). (v1.1)
- The rewrite: from a blank page; plain JavaScript in layers; new tables; thin strip; tools down the side; one drawn icon set (his own much later); a calmer table, or none; a phone for look, flip, talk and note; shapes, snap, text, hatch control; CAD export; Find; the cut drawn on the plan; a window into another project; PDFs from Dropbox, Drive and Box. A line drawn inside an open lens goes on the detail sheet. Nothing goes live until it is finished. (v1.2)
- Left in 1.7.0: rain, sag, animation, splats. Printing to PDF was not picked. (v1.2)
- **His aim:** tighten the critical features so it works cleanly and other people can try it. A list of examples to show it off, not built: `ideas/show_off.md`. (v1.2)
- **A tracker** of each tool and command. Usage → Copy for Claude says what he uses; ask for it before choosing what to build next. (v1.2)
- 1.7.0 and 2.x do not share new work. (v1.2)

### 2026-12-25: wood framing lessons, and a repo of its own (chat)
- Research, lesson plans, a schematic, scenarios, agents to build it, and a separate game page; then merge. The engine is expected to improve over time.
- Defaults taken, not confirmed: one mission inside a general app; beginners on iPad or desktop; a 2x4 wall, header stated.
- The project graduated from ShimmyCane/Index to `ShimmyCane/Drawing-on-Vellum`. The old versions (V0.12 and V1.7.0) stay in the Index history.

### 2026-12-28: share, about, accounts, small to-dos (chat)
- **Share by link:** a copy, not the live project; no expiry date; recordings, words and notes left out (choices made for him). Database side applied on his yes.
- **Accounts:** others only look; no accounts. Stage 1 (a link whose copy can be updated) was asked for and built. Plan: `planning/accounts/plan.md`.
- **About a project:** size, last edited (the device name he gives it, kind, IP address), recorded AI use.
- The AI panel is last on the strip and says it is a placeholder. Lessons opens from Settings, not from the strip.
- Sheets panel: New sheet, New 3-D view, Spread, Save layout, Restore layout. New plan, Fold the others and Stagger left the panel; they are still commands. Three slots kept in the project record.
- A folded sheet keeps its room: new sheets, Spread and restored layouts do not use it.
- A project from PDFs, one print sheet for each page (`tools/make_project.js`).
- Favourites on the sheet's bar: "sheet panel" was read as the sheet on the table, whose name bar had only the fold arrow. Not confirmed with him.
- The drafting table of 1.7.0 comes back as a choice of table. Rain and sag are not carried over.

### 2026-12-31: textures and cameras (chat)
- Textures belong in the app's 3-D view, off until switched on, not on a separate page. Black stripes on white, carried over windows; only the ceiling rope lights have colour, and they move.
- A model from photos beats sheet sizes. The photos showed people and stay out of the repo; heights are by eye and not confirmed.
- Camera angles: a camera stood on a plan makes a linked 3-D view.

### 2027-01-01: cleanup (chat)
- Review the lessons and make the code easy to read and extend, with tests, edge cases, memory and speed, using agents.
- **His idea:** slow the pace of saving on a big project. The pause grows with what is waiting (up to 10 s), still within a minute.
- Page tests run on GitHub for each pull request. The version is bumped by the workflow on merge, never by hand.

### 2027-01-02: documents, what stays, what next (convo v1.3)
- The 2.1.0 rewrite folder is archived (`archive/rewrite-2.1.0/`); what was still true moved to `schematic.md`, `features/` and `ideas/show_off.md`.
- The convo rounds stay as they are, with an index (`convo/README.md`).
- One design brief (`schematic.md`) and one decision record (this file). `vision.md` stays word for word.
- The Frame it wall game stays in this repo: teaching construction is part of Vellum now.
- Skating tracks and shaded backs stay.
- All five explorations at once, by helpers: accepting model parts as part of drawing, level of detail by zoom, the research as checks on a detail, tracing large PDF sets, a field test on the iPad. Findings in `ideas/explorations/`.
- Both open bugs fixed now, without another round.
- **Walk in a 3-D view** (chat): W and S walk, Q and E step to the side, X turns round, as the owner asked; A and D turn, the usual pair. Shift is three times as fast, the arrows walk and turn too. It is a mode (Walk, or Escape to stop) so A, E and X are not the arc, the eraser and the section line while walking. A view that goes round the model stands where it looks at 5'-6" and goes back to going round when Walk ends; a camera view keeps where it was walked to.
- **The Sheets panel** (chat): each row's picture is the sheet as last drawn, also while it is folded or hidden on the table, and a 3-D view's picture is made again once the 3-D has opened. The words no longer say folded or contents hidden: the table shows a fold, and the row's eye shows hidden.
- **The section cube** (chat), in place of Height of the cut on a 3-D view: a cube in the upper right turns with the view; a tap on a face cuts through the middle of the model, taking that side away; a drag slides it; after 3 seconds the cube fades to half and drags turn the view again; a tap on the cube again shows Adjust, Reset, Additional and Custom. Readings of ours: Additional means the next face tapped adds a cut, so a model can be cut from two or three sides at once; Adjust means drags slide the last cut for 3 more seconds; Custom shows three rings (red x, green y, blue z) over the view that turn the last cut about the point of it nearest the middle of the model; the choices and the rings wait 6 seconds. Plans keep Height of the cut. An older view cut at a height shows as one level cut.
- **The 3-D panel** (chat): the layers of the model, one for each accepted version, named by the note their parts carry. For the 3-D view in use, an eye leaves a layer out (the view's layersOff) and a tap shows the model up to it (its version). The model is not changed, and neither is Undo, as with a view's angle.
- **Bring your own AI** (chat): the page stays static, a framework and viewer; the person's own AI does the modelling. The README points AIs to one instructions file, `AI.md`. The button copies a prompt with that file, a link to their own copy (Dropbox, Box and the like, so it never goes into this database) and the drawings when small; the AI hands back a changes file, pasted, as a file or a link (`#take=`), whose parts come in as proposals. Dropped from the first plan: per-project keys and server functions on Supabase, since only the owner can sign in to this site today and the copy would live in the owner's database. Kept for later if other people get accounts.
- **The drawings in words are read to 1/16 inch** (chat, after two fresh AIs tried the prompt): to one decimal, a leg drafted at 5 3/4" read as 5.8" and parts stood a hair off each other, and -25.25 and 25.25 read differently.

## Open

- **Skating tracks:** "keep the animation path" (v1.3) is read as keeping the track sheets. The animation itself is not in 2.x; bringing it back would be new work. Not asked yet.
- **Bring your own AI:** not tried with a real Dropbox, Box or Google Drive link from the page (a browser may not be let in by Box or Drive); not tried with ChatGPT.
- **Textures:** how his own lines should read over the stripes (they are faint at a distance).
- **Favourites:** the reading of "sheet panel" is not confirmed.
- **Lessons:** small tap targets in the app's lessons; progress is per device; students cannot sign in; no page was opened for the research, so its figures are unverified; load-path words unchecked; hand placement and rules handle one opening.
- **The shield:** openings only, as built. Not confirmed.
- **Not tried on a real iPad or Pencil:** cameras, the drafting table, favourites, textures, lessons, the saving pace. Not measured: a frame while panning a sheet in use.
- **Bugs being fixed (v1.3):** an empty print set made the sheet in use throws in `features/prints.js`; stone and gravel hatches are slow past a few thousand corners.
- Older questions from the 1.x rounds that were never answered, most of them moot since 2.1.0: which CAD tools first, where a paste lands and whether "no limit on layers" meant something else (v0.9); whether sheet G should be a track (v0.8); how worn a new sheet should look, museum and foam board, what comes next (v0.7); whether a 3-D overlay must match in inches, and where ISSUES starts (v0.5); the zigzag on sheet D, a pin after an undo, notes per project (v0.4); letters and sheet words (v0.2).

## Sources read

- Quick Detail at `9322299` and Make 3D at `20008e2`, read only. Vellum has its own small model (parts) and views. three.js r160 vendored.
- Shimmy-Splat-Scan at `88ceb3d`, Mind Palace, Generate Clouds and Detail Library, read only. Splat repos hold viewers but no splat files; real captures of rooms or people never go in this public repo.
- A tracing test on 2026-12-24 listed the drafting commands that were missing (shapes, a leader with a bend, text over several lines, hatch angle and scale, CMU and loose-fill hatches). 2.1.0 built them.

## Lessons

### Working with the owner
- **A long brief is not the purpose.** The brief read as architecture; the owner wanted invention and a way to test together. Ask what the first session with it will look like, before building on the examples in a brief.
- **Read the notes again just before merging.** More may have come in while the first were built, and one may change how a feature just built should behave.
- **Look for a request that was not in the notes.** When he says "I had requested", write the request in the convo at once.
- **Do not offer everything because it is possible.** Any drawing can be a path, so all were listed, and the list made no sense. Let the person mark the few that are meant for it.
- **Two kinds of delivery.** Drawings go to the database and show at once; code needs a merge. Say which part is where.
- **Look at his data before designing.** One read showed he had already drawn a detail in place inside its bubble. That settled what a lens does.
- **"It is red" meant "not accepted yet".** All 504 parts of the model were proposals. Read the data before changing colours. A status colour that covers everything says nothing; make it a switch.
- **Say how you read a loose request.** Build the most likely reading, then name it and ask.
- **"Not in this repo" is not "not available".** The 1.7.0 code is in the ShimmyCane/Index history; a read-only clone of the last 1.7.0 commit gave what was needed to port.
- **Port the look, keep the new behaviour.** Only the table, the pictures and the taps were carried over from 1.7.0, and each tap runs an existing command, so no tool exists twice.
- **A look belongs in the app's own viewer.** A separate 3-D page was turned down.
- **Built and tested is not tried.** Say what has not been used on a real iPad.
- **Count before redesigning, and say which counts come from Claude's own tracing.**

### Reading drawings and building models
- **Look at the drawing, not its measurements.** The first skate was built from stroke sizes and boxes, and missed the wide ears, the curled blade and the zigzag support. Drawing the strokes as a picture showed all three.
- **A detail sketch needs a place before a meaning.** Check it against the other views before deciding what it is.
- **A spoken definition needs a sentence that names the sheet.** "This is a plan" defines; "the plan is to add a perch" must not. Test the false phrases as well as the true ones.
- **A new version is a delete and an add in one revision.** The old version stays in the log and can be pinned.
- **Move the model under the drawing by re-reading the drawing.** An offset stored beside the strokes would make every size and touched part wrong for the AI.
- **Proposals are not the student's work.** `app.model()` lays AI proposals on top; anything that grades must replay accepted entries only.
- **A script's part ids are not identities.** Anything that remembers a part needs ids from the part's role.
- **Many thin repeated parts want one part each.** A box with `wave` draws a whole bent blade.
- **Judge a render with the app's own renderer, from eye level.** A preview without edge lines made 130 blades look like a flat ceiling.
- **Tracing from a picture:** scale from a known height first, check it with a second known measure, and trace in the sheet's own inches. A dimension reads its length from its endpoints. Text height is in sheet inches: check the render at the size it will be seen. Keep the owner's own measurements as the anchor. A test render is not the app: ask the owner to check the sheet on the iPad.
- **A drawing that mixes a section into an elevation should be split,** and its heights checked against the levels before any sketch is laid over it.
- **A material is a set of values, not a name.** Vellum at 25% see-through is opacity 0.75; mylar at 50% is 0.5. Say which part is missing, rather than calling it done.
- **Check a placement against the page.** A wrong offset is easier to see on the picture than in the numbers.

### Writing to the database
- **Writing rows to the database skips the app's checks.** Read one live row of each kind first, check a new record against what the app's own code writes, and write through the app or a checked script.
- **Back up before every write, and write against `updated_at`,** so a change made elsewhere is refused, not overwritten.
- **Test that a value survives a reload and a lift.** A lift and a drop reset a sheet to the app's defaults.
- **A security test needs a control.** Run it once against an open policy and see it report the leak.
- **A storage policy that lets a visitor read a file also lets them list the folder.** Keep the bucket private and have a function hand out a short signed address.
- **A copy made for someone else outlives its project:** deleting a project has to revoke its links.
- **A browser gives neither the computer's name nor its own IP address.** Let the person name the device, and read the address in the database.

### Saving and data
- **A local copy must not push before it has compared.** A second device with an empty board would have overwritten the work.
- **A list copied before an upload is stale after it.** Change one item by its id instead.
- **An old version that shares the data limits the new one.** Test both ways.
- **When a label can be edited, stop building ids from it.** Look sheets up by number, and keep the id.
- **One row for each line,** so two devices can draw on one sheet and no sheet's save grows with its age.
- **"Closed while busy" needs its own test.** A `leaving` event, told while the old project is still open, gives every part one place to finish.
- **Two devices and a deletion:** send the deletion of a container after what was in it.
- **Fixed ids on example data mix two people's projects.** Give each look at an example its own id.
- **Save a setting at once.** A delayed save lost a changed shortcut on a quick reload.
- **A cache that counts keys beats one that reads records.**
- **One listener that throws must not silence the others.**
- **A step after Undo is a new step.**
- **A change begun inside another is part of it:** one Undo step under the outer name.
- **Pace saving by size:** a second more for each 500 records waiting, up to 10 s, and still within a minute.

### Code and tests
- **A stand-in database should be as strict as the real one:** refuse unknown columns, check `not null`. A new SQL file must be named in `tests/page.js`.
- **Test two features on one object, not only side by side.**
- **Test a dialog inside the real page,** and measure a placed panel against its frame: a class name is shared by the whole page.
- **Check an exported file with someone else's reader.**
- **A new kind of item changes old defaults;** the older tests catch it.
- **An old test that fails may be the first to see it.** Do not raise a limit to make it pass.
- **A test that fails now and then is telling the truth about something.** Measure the failure on main first. A browser test must wait for the words, not read them once.
- **A test that looks only at the page misses covering.** Look at a screenshot.
- **`node --check` does not catch a clashing name** used before it is made. Only the browser test does.
- **Probe an edge case before calling it a bug.**
- **Load the rules before anything else.** `tests/test_loads.js` loads every script in page order in node and pins the order commands, tools and features register in.
- **More tests find more than an audit does.** `tools/test_all.sh --coverage` shows which lines any test reaches.
- **One function for "which way does this sheet look"** (`viewOf(sheet)`), and one for everything measured from an origin.
- **Hide by rule, in one place;** make a window follow from its page, never stored by hand.
- **Two answers need two rules.** For water a small gap is a hole; for inside and outside it must be closed.
- **No figure, no answer.** A material with no stiffness worth trusting is listed and disabled, not guessed.
- **Check that things overlap, not that one is lower than another.**
- **Help text is one list** (one table finds what is showing, and a test catches an id that no longer exists). One entry for each command gives the button, key, help, search and usage count together.
- **A command's `when` must look at what it was asked to act on.**
- **A tool that lies on the paper also catches the other hand's gesture.** Ask the pointer type: the Pencil rubs, a finger moves.
- **What is hidden must not be erased.**
- **With a selection, a style change is for the selection only.**
- **A bar at the bottom covers the drawing;** run the layout checks at phone width for every added control, and fit full screen above the tools' real height.
- **A tap target is the drawn size.** Snap generously or draw larger.
- **`game/index.html` loads board files without the rest of the app.** A board file that calls a new `V.*` part must check that it is there.
- `js/data/data.js` is near the 400-line limit. Split before adding much to it.
- **Turn off script evaluation in pdf.js 3.11** (CVE-2024-4367), and read a big PDF through `PDFDataRangeTransport` over `file.slice`.

### Speed
- **Time the frame, not the script.** Canvas work is done after the script returns: read one pixel back to time it, at `deviceScaleFactor` 2, against the version before.
- **What does not change should be a picture.**
- **Three picture sizes, chosen by screen pixels,** drawn straight from the decoded picture.
- **Ask whether something changed before working it out again** (`doc.version()`).
- **One canvas budget for the whole page** (`core/budget.js`).
- **Every part is convex, so a cut is short;** a filled cut in 3-D needs no new geometry.

### Working with agents
- **Read first, then build.** Read-only reviewers first; their findings become the builders' lists.
- **One written contract and a shared core before parallel builders:** the record's shape, the function names, who may touch which file. Write the unit in it, then test one builder's number against another's.
- **Give each agent a worktree or its own files,** and one marked block each in `index.html`. Run the whole test set again once all are in.
- **Ask each agent to put a rough working version in place first,** and let agents message each other.
- **Check unreviewed agent work before committing it:** outside addresses, network calls, private names, files outside the project.
- **A usage limit can stop all agents at once.** Commit a snapshot, set a wake-up, resume them by message.
- **Let a checker try to lose work before anything else,** and report each finding at once.
- **Agents side by side all write the same notes file.** Expect a conflict there and keep both sides.

### The repo
- **Chain the privacy scan to the commit with `&&`.** Run as separate lines, the scan said BLOCK and the commit went ahead.
- **Archive the version that is live, unchanged,** and check that an archive stands alone.
- **When a folder moves, search every form of its name:** plain, relative (`../v1.7.0/`) and URL-encoded.
- **The Pages address is case-sensitive:** `https://shimmycane.github.io/Drawing-on-Vellum/`. Every link uses the GitHub casing.
- **Script the steps done every time:** version and tint, all tests, pictures of a model, walls from a few numbers.
