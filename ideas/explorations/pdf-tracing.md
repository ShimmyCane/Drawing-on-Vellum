# Tracing PDF sets: big drawing sets from Dropbox

What happens today when a big set (say 80 pages at 36 x 24) is brought in, what to change, and how to get the file out of
Dropbox. Numbers marked *from the code* are read off the code; numbers marked *guess* are not measured. Nothing here was
tried on an iPad or on Dropbox.

## How it works today

- **Ways in.** Import a PDF (the file picker, which on an iPad is the Files window, and Dropbox is in there once its app
  is turned on in Files), dragging a PDF onto the page, and "PDF from Dropbox / Google Drive / Box"
  (`js/features/cloudfiles.js`). The Dropbox button is already written, with the Dropbox Chooser, but
  `js/data/services.js` has no app key yet, so it only shows the steps to register one. There is no share target (an iPad
  cannot share a file into a web page) and no "paste a link".
- **Reading** (`js/features/prints_import.js`, `js/board/pdf.js`). The PDF is read in 1 MB pieces with `file.slice`, never
  whole. **Every page is drawn at import**, one at a time, into one canvas at 200 dpi but no more than 4500 px on its long
  side, then kept as three JPEGs: 320 px (`-t`), 1200 px (`-s`) and 4500 px (the page id). Pages are laid in stacks of 10
  (`P.PART`), each as soon as it is read; at most 300 pages (`P.MOST`). Cancel keeps the stacks already laid. The PDF itself
  is **not kept**.
- **Storing.** The three JPEGs are media records: on the device in IndexedDB first, then sent to the Supabase bucket once
  signed in. A file over 25 MB stays on the device (`js/data/media.js`). Another device fetches a page's picture the first
  time it is shown, at the size the screen needs.
- **Showing** (`js/board/images.js`, `js/core/budget.js`). Already lazy: only the page that is up is painted, at the
  smallest of the three sizes that is sharp; two are decoded at a time; decoded pages keep to 128 MB and the longest unused
  goes first. The whole page budget is 384 MB, the number widely reported for Safari on an iPad.

## What a big set costs

| | 80 pages at 36 x 24 | from |
|---|---|---|
| Pixels read per page | 4500 x 3000 = 13.5 million (125 dpi, not 200: the 4500 cap wins) | code |
| Canvas held while reading | one at a time, 54 MB (new test below checks this) | code |
| Stacks on the table | 8 stacks of 10 | code |
| Time to import | perhaps 2 to 8 s a page, so 3 to 10 minutes, screen on | guess |
| Kept per page | perhaps 1.5 to 3 MB (mostly the 4500 px JPEG) | guess |
| Kept for the set | perhaps 120 to 240 MB on the iPad, and the same sent to the bucket | guess |

What breaks or gets slow:

1. **Import time.** Every page is drawn full size before you can turn to it. If the iPad sleeps or Safari goes to the
   background, reading stops; stacks already laid stay.
2. **Sharpness.** A 36 x 24 sheet is kept at 125 dpi. 3/32" text is about 12 px tall: readable at page size, soft when
   zoomed in on a detail. More dpi is not possible in one picture: 200 dpi would be 7200 x 4800, past what an iPad canvas
   takes. todo.md already asks for a real try of small detail text.
3. **Nearly square sheets came out blank on an iPad** (most likely): 4500 x 4500 is 20 million pixels, past Safari's
   canvas limit of about 16.7 million (widely reported). **Fixed in this branch**, see below.
4. **Storage.** Every page of every set goes to the bucket. If the bucket is on Supabase's free plan (1 GB, from what I
   know; unverified), four or five big sets fill it. On the iPad, Safari can clear a site's storage after some weeks
   unused unless the app is on the Home Screen; the app never asks for persistent storage (`navigator.storage.persist()`).
   Pages already sent come back; unsent ones would be lost.
5. **The Dropbox button reads the whole file into memory** (`res.blob()` in `cloudfiles.js`), unlike the picker, which is
   read in pieces. A 150 MB set may be too much for an iPad tab (guess).

## What to change for big sets

In order of value for effort:

1. **Quick pass, then fill in.** At import draw each page only at 1200 px (about 1/14 of the pixels), so all 80 pages are
   on the table in a fraction of the time. Keep the PDF on the device (a media record kept `local`), and draw the 4500 px
   picture of a page the first time it is shown large, the page that is up first, the rest while the app is idle. The
   board already asks for the size it needs, so this is mainly a reader behind `images.js` for a missing big picture.
   Cost: the PDF takes room on the device; another device shows the 1200 px picture until the big one is sent.
2. **Keep the screen on while reading** (`navigator.wakeLock`, in recent Safari; unverified on iPad), so a long import is
   not cut off.
3. **A page index.** The Go to list says "Page 12". pdf.js can give page labels and bookmarks in one call each; Revit
   usually bookmarks each sheet with its number and name (unverified). The list could say "A201 Elevations", and pages could
   be numbered from it, as `tools/make_project.js` does from a list.
4. **Let go of what is on the device.** The decoded pictures are already let go by budget. What is not: files on the
   device. A set not opened for a while could drop its 4500 px files that are already in the bucket (the records stay;
   they come back when shown).
5. **Sharper than 125 dpi, later, only if needed.** Draw small tiles of the zoomed part straight from the kept PDF. This
   needs the PDF on the device (or reachable, see the link below) and is the biggest change; wait for the owner's try.

## Getting the file from Dropbox

| Option | Setup | Good | Not so good |
|---|---|---|---|
| **A. Files window (works today)** | Dropbox app on, in Files | No code, nothing to register; read in pieces | Files downloads the whole file first; a few taps deep |
| **B. Dropbox Chooser (written, not switched on)** | Owner registers a Dropbox app and puts its key in `services.js` | A button in the app; only the chosen file is read | Needs a Dropbox sign-in in Safari too; reads the whole file into memory (fix: save it to the device in pieces first) |
| **C. Paste a shared link** | None | The set could remember where its PDF is, so any device can read pages from Dropbox again instead of the bucket holding every page | Unverified that a browser may fetch it (below); anyone with the link can open the set, which matters for a client's drawings |

On links (reasoned, **not checked**, nothing was fetched): a shared link such as
`www.dropbox.com/scl/fi/<id>/<name>.pdf?rlkey=<key>&dl=0` becomes a download with `dl=1`. But `www.dropbox.com` most likely
sends no CORS header, so a page's `fetch` would be refused. Changing the host to `dl.dropboxusercontent.com`, keeping
`rlkey`, is commonly used to get the file itself, and that host has been known to send `Access-Control-Allow-Origin: *`.
Whether it still does, and whether it answers byte ranges (so pdf.js could read pages without the whole file), needs one
try from the real site. The Chooser's own "direct" links are on that same host and last four hours.

**Recommendation.** Keep A as the way in now, and do change 1 (quick pass, then fill in) first: it is what makes an
80-page set usable. Switch on B when the owner has ten minutes to register the app key, and make it save the file in
pieces. Try C's one fetch before building anything on it; if it works with byte ranges, it is the lightest way of all
(nothing big uploaded), but it asks the owner to keep public links to client drawings.

## Questions for the owner

1. How big is a real set: pages, sheet size, MB? Is it one PDF, or one PDF per sheet?
2. Does the 125 dpi picture read well enough on the iPad when zoomed into a detail? (todo.md's try answers this.)
3. One set of 80 pages, or stacks of 10 as now?
4. Should every page go to the cloud, or only the pages you trace on?
5. Are shared Dropbox links fine for client drawings, or only the Files window / Chooser?

## Built in this branch

- `js/board/pages.js`: `readScale(w, h, long)`, the scale a page is read at: 200 dpi, at most 4500 px long, **and at most
  16 million pixels in all**, so a nearly square sheet is read at 4000 x 4000 instead of a blank 4500 x 4500. A page of no
  size gives 1, not NaN. `js/board/pdf.js` uses it. A 36 x 24 sheet is read exactly as before.
- `tests/test_pdf_import.js`: the sizes above, and the real import loop (`prints_import.js`) run in Node on a made-up PDF
  of 200 sheets at 36 x 24, with pdf.js and the JPEGs stubbed: 20 stacks, 600 pictures, one 54 MB canvas at a time (within
  what `budget.js` keeps room for), tidied after each stack, closed once; Cancel at page 35 keeps 3 stacks and reads no
  more; 400 pages reads the first 300 and says so. Time and file sizes are not measured: a stub cannot.

## Notes for the brief and lessons

- Lesson: **Keep a canvas under 16 million pixels, not only under a long side.** A cap on the long side alone lets a
  square page past the iPad's canvas area.
- Lesson: **A feature's loop can be tested in Node with its browser parts stubbed** (`tests/test_pdf_import.js`): set
  `globalThis.window` and `document`, stub `V.pdf`, and load the feature file.
- Brief: a big set costs about 54 MB of canvas while reading and all its pages in the bucket; import time and kept size on
  an iPad are still not measured. The Dropbox Chooser is written and waits for an app key.
