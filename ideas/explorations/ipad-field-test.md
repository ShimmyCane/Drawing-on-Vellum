# A field test on the iPad

Written 2027-01-01 without an iPad. Everything here was read from the code or tried in a browser test that acts like an
iPad (`tests/smoke_ipad.js`). Only a real iPad and Pencil can say whether it feels right. The checklist below is for
that session; the list of risks after it says what to watch most closely.

## In short

- The input code is careful: the Pencil always draws, a finger slides, two fingers pinch, a palm under the Pencil is
  left out, and a system cancel drops the line. Most of it has tests (`tests/test_input.js`, `tests/smoke_input.js`).
- The biggest unknown is the palm. Palm rejection leans on how wide Safari says a touch is (`PALM = 70` px in
  `js/board/pointers.js`), and on the board only. Nobody has seen what width an iPad reports for a resting hand.
- Three small fixes went in (below): a finger no longer draws by surprise on a device that has seen a Pencil, two quick
  taps on a button can no longer zoom the page, and a near-square PDF page is kept small enough for Safari to draw it.

## Before you start (5 minutes)

1. Decide where you test: in a Safari tab, or from the Home Screen. **They keep separate storage.** What you draw in a
   Safari tab while not signed in does not show in the Home Screen copy, and the other way round. Signed in, both get it
   from the database. For this test, sign in (Settings ⚙️), so nothing is lost either way.
2. Have a PDF of two or three sheets in Files, and one photo.
3. Keep this list open on another device, or on paper. Write down what got in the way as it happens, in your words:
   what you did, what you expected, what happened.
4. Note the iPad model, the iPadOS version, and the Pencil (first generation, second, USB-C or Pro). The Pencil hover
   (task 12) needs an M2 iPad Pro or later.

## The checklist (about 30 minutes)

Each task: what to do, what to look for, and a line for what got in the way.

**1. First touch, before the Pencil (1 min).** Open the app. Before the Pencil touches the glass, slide the table with
one finger.
Look for: on the very first visit a finger may draw a line instead (that is the setting "Draw with a finger", on by
default where there is no mouse). After the Pencil has drawn once, a finger should slide from then on, after a reload
too (new in this branch). Open ⚙️: does "Draw with a finger" say what the finger does?
Got in the way: ____

**2. A plain line (1 min).** Make a sheet, take the Pencil tool, draw a few slow lines and a few fast ones.
Look for: the line starts exactly under the tip, with no gap at the start; fast curves stay round, not cornered (Safari
may give fewer points than Chrome); harder presses draw darker; no lag behind the tip that bothers you.
Got in the way: ____

**3. Rest your hand (3 min).** Draw a page of short strokes the way you really draw: hand on the glass, lifting the
Pencil between strokes, the side of the hand sliding about.
Look for: the table sliding or zooming under your hand, a stray line, a sheet picked or let go by itself, something
picked losing its handles. Try it on purpose: put the hand down first, then the Pencil; lift the Pencil and keep the
hand down; lift both and put the hand down again a second later.
Got in the way: ____

**4. The hand on the bars (2 min).** Draw near the bottom bar and near the strip of panels on your drawing side, so the
hand rests on them.
Look for: a button pressed by the palm (a panel opening, Undo, a tool changing). Palm rejection works only on the
table, not on the bars.
Got in the way: ____

**5. Two fingers (2 min).** Pinch in and out, slide with two fingers, lift one finger and put it back, put a third
finger down.
Look for: the place under your fingers staying under them; no jump when a finger lifts; the page itself never zooming
(only the table); nothing drawn. Three fingers: does iPadOS show its undo or copy menu?
Got in the way: ____

**6. Taps (2 min).** Tap a sheet to choose it, tap it twice to come close, tap the bare table to let go. Tap Undo twice
quickly. Tap a tool twice quickly.
Look for: a tap twice that comes close when you wanted two separate taps, or the other way round; the page zooming on
two quick taps on a button (fixed in this branch, check it).
Got in the way: ____

**7. Hold the Pencil still (1 min).** Draw a line and hold the tip still at the end for a moment.
Look for: it becomes straight after about half a second. Does that happen when you did not want it, for example when
you pause to think mid-line?
Got in the way: ____

**8. Long press (1 min).** Press and hold with a finger, and then with the Pencil, on the table, on a tool button, on a
panel's words, on a picture in a list.
Look for: the iOS loupe, a text selection, a "Copy / Look Up" menu, a "Save image" sheet. None should show on the table
or on buttons. Words in panels may still be picked; say if that gets in the way.
Got in the way: ____

**9. Edges (2 min).** Start a stroke at the left and right edges of the table, and near the bottom. With a finger,
swipe in from the left edge.
Look for: in a Safari tab, a swipe from the left edge can go **back a page** and leave the app (from the Home Screen it
cannot). A swipe up from the bottom may show the Home Screen or the Dock and cut the line short (the line should then
be dropped, not half kept).
Got in the way: ____

**10. Words and the keyboard (3 min).** Write a note with the Text tool, rename a sheet, use Find, type a length such
as `4' x 8'` in the bottom bar.
Look for: the on-screen keyboard covering the box you type in; the page staying shifted up after the keyboard closes
(the bars out of place, or taps landing in the wrong spot); the Pencil's Scribble turning handwriting into text inside
a box (it may help or get in the way); with a hardware keyboard: Space held slides the table, Cmd+Z undoes.
Got in the way: ____

**11. Prints and pictures (4 min).** Bring the PDF in (Import a PDF), turn pages, trace on one, snip part of a page. Add the
photo, and one from the camera.
Look for: how long each page takes to appear; a page that stays blank or grey (a Safari canvas limit); the tab
reloading by itself (Safari ran out of memory: note what you had open); the file picker reaching Files, iCloud and your
cloud apps.
Got in the way: ____

**12. Pencil hover (1 min, M2 iPad Pro or later).** Hold the Pencil just above the glass with a drafting tool in hand.
Look for: the tool showing where it would land. There is nothing for the Pencil's double tap or squeeze: a web page is
not told of them. Say what you reached for.
Got in the way: ____

**13. 3-D and talk (3 min).** Open a 3-D view and turn it with one finger, zoom with two. Press Talk, say a sentence,
stop.
Look for: the view turning smoothly; the microphone permission asked once; the words written out (Safari uses Siri for
this, so Siri must be on); the sound saved and played back.
Got in the way: ____

**14. Leave and come back (2 min).** Draw a line, switch to another app at once, come back. Lock the iPad for a minute,
come back. Turn the iPad between upright and lying down.
Look for: the line still there; "saved" in the top bar soon after; the table keeping its place when the iPad turns;
nothing cut off at the bottom (the home bar) or the top.
Got in the way: ____

**15. Save a copy (1 min).** Projects → Save a copy. Then Open a copy of that file.
Look for: the file going to Files with its name; opening it back.
Got in the way: ____

At the end: which three things got in the way most? Those are the next work.

## Risks only a real iPad can confirm

From reading the code. Each says where to look.

1. **How wide Safari says a palm is.** `js/board/pointers.js` leaves out a touch while the Pencil is down (always), a
   touch wider than 45 px within 350 ms after the Pencil lifts, and a touch wider than 70 px after a Pencil has been
   seen. If Safari reports every touch as narrow, or reports a palm as several small touches, a hand put down between
   strokes slides or pinches the table (task 3). This is the one number most likely to need tuning, and we cannot tune
   it without seeing real widths (see "A touch log" below).
2. **A palm before the Pencil moves the table a little.** A hand that lands first starts a slide (or, as two touches, a
   pinch) that runs until the Pencil lands; then it is put aside, but the table has already moved. A palm that lands and
   lifts without moving before the Pencil is a tap: on the bare table it lets go of what was picked.
3. **The palm on the bars.** The bars, strip and panels are ordinary buttons: a palm can press them (task 4). Only the
   board has palm rejection.
4. **Safari's own palm rejection and gestures.** Whether iPadOS cancels palm touches by itself while the Pencil is on
   the glass (a `pointercancel`, which the code handles), and whether three-finger swipes or pinches bring up the
   system's undo or copy menu over the page.
5. **Fewer points on fast strokes.** The code uses `getCoalescedEvents()` when the browser has it. Older Safari versions
   give one point a frame; a fast curve would then show corners (task 2).
6. **Back by swiping from the left edge** in a Safari tab (task 9). From the Home Screen there is no such gesture.
7. **The keyboard.** The page is fixed in place with `overflow: hidden`; Safari still shifts it to show a box being
   typed in, and some versions leave it shifted after the keyboard closes. Nothing in the code puts it back yet.
8. **Storage in Safari.** Work kept only on the device (not signed in) lives in IndexedDB. Safari may clear a site's
   storage after seven days without a visit in a Safari tab; Home Screen apps are spared. The Home Screen copy and the
   Safari tab have separate storage. The app never asks for storage to be kept (`navigator.storage.persist()`).
9. **Memory.** `js/core/budget.js` keeps all canvases under about 384 MB, a figure that is reported for iPads but was
   never measured. A tab that reloads by itself in task 11 means it is too high for that iPad.
10. **Talk.** Speech to text in Safari needs Siri turned on, and may stop after a pause. Sound is kept as `audio/mp4`
    where Safari cannot make `audio/webm`.
11. **Add to Home Screen.** There is no web app manifest and no Home Screen icon. Recent iPadOS opens a site added to the
    Home Screen as its own app anyway; older versions open it in Safari.
12. **The Pencil's double tap, squeeze and barrel roll** are not given to web pages, so they can do nothing here.

## What changed in this branch

- **A finger does not draw by surprise.** Before, "Draw with a finger" was on by default on a touch screen, and only the
  Pencil's first touch in each visit turned it off. So after every reload, the first finger on the table drew a line.
  Now the device remembers that a Pencil has drawn on it (`pencil` in the preferences, `vl2.prefs`), and from then on a
  finger slides the table from the start, and Settings shows the setting off. Someone who turns the setting on still
  gets it, as before. Files: `js/ui/ui.js`, `js/board/board.js`, `js/board/pointers.js`.
- **Two quick taps on a button never zoom the page**: `touch-action: manipulation` on the page (`css/base.css`). The
  table already had `touch-action: none`.
- **A held button picks no words and shows no menu**: `user-select: none` and `-webkit-touch-callout: none` on buttons.
- **A near-square PDF page is drawn a little smaller.** A page is read at up to 4500 px on its long side. A square page
  at that size is 20 million pixels, and Safari on iOS draws nothing into a canvas over 16.7 million (4096 × 4096), so
  the page would have stayed blank or failed. Pages of usual shapes (letter, A sizes, 24 × 36) are unchanged.
  `V.budget.fit` in `js/core/budget.js`, used by `js/board/pdf.js`.

## Tests

- `tests/smoke_ipad.js` (new, runs in CI only; there is no browser here): a page set up as Playwright's iPad Pro 11
  (touch, a tablet page, an iPad name). Pointer events made on the page with `new PointerEvent`, so a touch can be given
  a width: a Pencil line draws with pressure; a wide and a narrow touch while the Pencil draws do nothing; a palm down
  before the Pencil is put aside and its lift is no tap; two fingers slide the table; one finger slides after the
  Pencil; real touches dragged on the tools, the strip and the table, and a pinch on the top bar, leave the page
  unscrolled and unzoomed; after a reload the Pencil is remembered and a finger slides. It also checks the page asks
  for `touch-action: none` on the table and `manipulation` on the page.
  What it cannot tell: how Safari reports a real palm, Safari's gestures, the keyboard, memory limits, or the feel.
  Chromium is not Safari.
- `tests/test_input.js`: the first Pencil is told to the board once, and never for a finger.
- `tests/test_budget.js`: `V.budget.fit` keeps any canvas under Safari's limit and leaves usual pages alone.
- `tests/page.js`: `open({ context })` passes more to Playwright's `newContext`, for the iPad page.

## Ideas for after the field test

- **A touch log.** A setting (or a command, with help words) that keeps the last few hundred pointer events on the
  table: kind, width, height, pressure, time, and whether it was left out as a palm; with **Copy** to paste it back to
  us. One minute of resting a hand on a real iPad would tell us the right `PALM` width. About 60 lines in
  `js/features/`. Worth building before the test if the palm gets in the way.
- **Palm rejection on the bars.** While the Pencil is on the glass, and for a moment after, a touch on a bar or the
  strip is not a press.
- **Put the table back** if a palm moved it in the moment before the Pencil landed.
- **Put the page back after the keyboard** (`scrollTo(0, 0)` when no box has the focus), if task 10 shows it shifted.
- **Ask for storage to be kept** (`navigator.storage.persist()`) once signed out work exists, if Safari clears it.
- **A Home Screen icon and a manifest**, so it opens as its own app with no Safari edge gestures.

## Notes for the brief and lessons

- Brief: "Not tried: a real iPad and Pencil" still stands. The field test checklist is
  `ideas/explorations/ipad-field-test.md`; `tests/smoke_ipad.js` is the nearest a test can come.
- Brief: a device that has drawn with a Pencil remembers it (`pencil` in `vl2.prefs`): a finger slides the table from
  the start, and "Draw with a finger" shows off until someone turns it on.
- Lesson: a Safari tab and the Home Screen copy of the same site keep separate storage. Test signed in.
- Lesson: Safari on iOS has a limit on one canvas (about 16.7 million pixels) as well as on all canvases together
  (about 384 MB). `V.budget.fit(w, h)` is the one place for the first, as `V.budget.PAGE` is for the second.
- Lesson: pointer events made with `new PointerEvent` in a browser test can carry a touch's width and pressure, which
  the DevTools input commands cannot; use them for palm rules, and real input commands for what the browser itself does
  (scrolling, zoom).
