# The research as checks on a detail

2027-01-01. An exploration, with a small prototype in `js/core/assembly.js` (tests: `tests/test_assembly.js`). Nothing on screen has changed.

**This is a teaching aid, not an engineering or code check.** It shows how a wall assembly behaves in the simplest steady-state picture. It leaves out air leaks, rain load, sun, stored moisture, time and workmanship, and it knows no climate zone or code. Almost every number in `research/` was seen only as a search result (`research/README.md`). No R-value or perm is built in: the owner gives them.

## 1. What the research lets a program check

| Check | What it asks of the section | Research | In the prototype |
|---|---|---|---|
| Dew point plane | Where, going out through the layers, the wall is as cold as the inside air's dew point | `02_water` §3 (worked example, Magnus) | Yes |
| Warm-side vapour retarder | Is a layer under about 1 perm inside that plane? | `02_water` §3, `07_wood` §7 | Yes |
| Two vapour-tight layers | More than one layer under about 0.1 perm traps water | `07_wood` §7 | Yes |
| Vapour piling up at a cold face | Vapour pressure at each face (falling with 1/perm) against what air that cold can hold | `02_water` §3 names the Glaser method | Yes, as flags only |
| Drainage plane | Is there a water-resistive barrier, and is it inside the cladding? | `02_water` §1 (the 4 Ds), `07_wood` §7 | Yes |
| Gap behind the cladding | About 1 in behind brick or stone, 3/4 in behind stucco, 1/16 in behind lap siding | `07_wood` §7 (PNNL, not confirmed) | Yes |
| A way out at the foot | Flashing out past the face; weeps above it for masonry, 32 in apart at most | `02_water` §1, `08_cmu` | Yes, if the section says what is there |
| Shingle laps | Each upper piece of a membrane or flashing lies outside the one below | `07_wood` §7 | Yes (`laps`) |
| Sheathing or bracing | A stud frame needs sheathing or a brace to stand up to wind | `03_wind`, `09_wood_framing` | Yes, as presence only |
| Each part bears on something | Name what each part sits on | `01_gravity` §1 | Already: `V.floating()` on the model; framing rules in `wallcheck.js` |
| Capillary rise in a gap | h = 2γ/(ρgd): 1 mm lifts water about 15 mm, 1/4 in about 2 mm | `02_water` §2 | No; easy to add |

What stays out: sill slopes, drip sizes, flashing upturns and parapet heights (all "not confirmed"), wind pressure on a detail, and any structural sizing.

## 2. How a wall section is held today, and what it lacks

There is **no layer record**. A drawn wall section is loose items on a sheet: hatches with a `pattern` (`gypsum`, `batt`, `rigid`, `plywood`, `brick`, `cmusec`, `concrete`, `earth` ...; `core/hatches.js`), lines, polylines and words. `core/package.js` sends each hatch to an AI as `material: pattern`, with its middle and size. The model side is boxes: a stud wall's parts know their `role` and `stock` (`core/wall.js`); a CMU wall is boxes with a colour (`tools/cmu_wall.js`). `features/stacks.js` is sheets laid over sheets, not layers of a wall.

So a check has the **materials by hatch**, but not:

1. **The order and thickness of the layers at one place.** The hatches are areas; nothing says which lies next to which through the wall.
2. **R-values and perms.** `research/05_materials/materials.json` has `k_W_mK: null` for all 19 materials. Only XPS has a derived R-5 per inch (search result only). No perms anywhere.
3. **Which layer does which job.** No hatch means water-resistive barrier, air barrier, vapour retarder or flashing. Those are usually drawn as a line, and a line has no material.
4. **The cladding's kind** (brick, stucco, lap), for the gap it wants.
5. **What is at the foot of the wall** (flashing, weeps), which is a line and a note.
6. **Design conditions:** inside temperature and humidity, outside temperature.

## 3. Getting the layers out of a drawing

- **A line across the wall** (recommended). The owner draws a short line through the wall where it matters, like Measure. The app lists the hatched areas it crosses, in order, with the width of each (`V.geo.spans` already gives the crossings). A line it crosses with no hatch is a membrane: the app asks what it is, once. R and perm come from a small table of the project's own materials, filled by the owner, keyed by hatch pattern. Nothing is typed into a form twice.
- **Typed.** A short list on the sheet: "5/8 gyp, poly, R-21 batt, 1/2 ply, wrap, 3/4 gap, stucco". Quick, but it drifts from the drawing.
- **The AI reads it.** Copy for AI already sends the hatches; the reply could propose the layer list for the owner to accept. Good for old sections; slow for trying changes.

## 4. Showing results on a detail

1. **A test sheet laid over the detail**, as `research/README.md` suggests. Drawn in red: the temperature line across the section, the dew point plane as a dashed line through the layer it falls in, a mark at any face where vapour piles up, and arrows where water runs down the plane and out at the foot. The result stays with the version it tested.
2. **A small graph beside the line across the wall.** Temperature through the layers, the dew point as a level line: the picture in every building science book. Drawn as a draft while the line is held, not saved.
3. **A checklist on the picked bar**, rule by rule: passes, fails, or "cannot tell" with the reason (a layer has no perm, the section does not say what is at the foot). Tapping a rule lights the layers it names. Same shape as the framing checks (`wallcheck.js`).

## 5. Recommendation

Keep the pure checks (done here), then build **one** thing on screen: the line across the wall, giving the graph (2) and the checklist (3), behind a preference under `vl2.prefs` that is off by default. Leave the overlay sheet (1) for later; it needs a way to keep a result with a version. Do not ship R-values or perms as facts: let the owner fill the project's materials, with a source for each.

## 6. The prototype

`V.assembly` in `js/core/assembly.js` (about 140 lines, no drawing):

- `dew(layers, { inside: { t, rh }, outside: { t, rh }, unit: 'C' | 'F' })` gives the dew point, the temperature at each face, the dew point plane (layer, share through it, R from the inside), and the vapour pass when every layer has a perm.
- `check(layers, conditions, base)` gives those plus rules `{ id, title, why, ok: true | false | null, layers }`; `null` means it cannot tell from what it was given.
- `laps(pieces)` finds upper pieces that lie inside the piece below.

Layers go inside first: `{ name, r, thickness, perm, role, kind }`. R can be in either system, as long as it is one for the whole list. The tests use the worked example in `02_water` §3: faces 19.73, 19.09, −7.46, −9.58 °C; dew point 6.9 °C; plane 46% through the insulation, 1.33 m²K/W from the inside. With made-up perms (gypsum 50, batt 30, sheathing 0.7), vapour at the inside face of the sheathing is 9.65 hPa against 3.50 that air at −7.46 °C can hold; polyethylene (0.06 perm) on the warm side brings it to 2.89.

## 7. Questions for the owner

1. When you say "detail" or "wall section", do you mean the whole wall from footing to roof, or one place through it? The line across the wall checks one place.
2. Would you fill R-values and perms for your own materials, once per project, or would you rather the app held a starting table you correct?
3. Which units do you want the check in: °F and US R-values, or both?
4. Which climates do you design for, so the design conditions can start near yours?
5. Should membranes and flashing get a hatch (or a line type) that says what they are, so the check need not ask?

## Notes for the brief and lessons

- Brief: a pure `V.assembly` (dew point, vapour, water and wind presence checks on an ordered list of layers) is in `js/core/assembly.js`, not wired to the screen. Finding: `ideas/explorations/research-checks.md`.
- Lesson: the materials research has no R-values or perms, so any thermal or vapour check must take them from the owner; say "cannot tell" rather than guess.
- Lesson: a drawn section has no layer order. The cheapest way to get one is a line across the wall, read through the hatches it crosses.
