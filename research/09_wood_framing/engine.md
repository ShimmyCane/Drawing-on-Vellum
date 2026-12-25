# What the engine can know and test

Built on the model in `js/core/model.js` (parts are boxes: `center`, `size`, `turn`; inches; z up) and the part names `tools/stud_wall.js` already writes. Reasons and sources: [`notes.md`](notes.md) (S numbers).

Each rule is marked **geometry** (checkable from boxes) or **words only** (needs load, material, nails or place, which boxes do not hold). Tolerances are design choices for the game, not code.

## 1. Tolerances

| Name | Value | Use |
|---|---|---|
| `touch` | 1/16 in | two faces count as touching |
| `gap` | over 1/16 in | open joint where bearing is expected |
| `clash` | over 1/16 in on all three axes | two solids occupy the same space |
| `layout` | 1/4 in | stud centre against the o.c. grid |
| `line` | 1/8 in | faces in one plane (flush wall) |

Turned boxes (braces) need their own test; the rules below assume `turn` is [0, 0, 0].

## 2. Properties per role

Derived from the box, never typed: `grain` = longest axis (true for framing lumber, not for sheets or very short blocks, so store it when known); `section` = the other two sizes.

| Role (`name`) | Grain | Section | Loaded | Must bear on | Must be borne on by |
|---|---|---|---|---|---|
| bottom plate | horizontal | 1.5 high x wall depth | across grain | floor or foundation | studs, kings, jacks, cripples under |
| stud | vertical | 1.5 x depth | along grain | bottom plate | top plate |
| king stud | vertical | 1.5 x depth | along grain | bottom plate | top plate |
| jack stud | vertical | 1.5 x depth | along grain | bottom plate | header |
| header | horizontal | 2+ plies x depth, on edge | bending; across grain at ends | two jacks or more | cripples over or top plate |
| rough sill | horizontal | 1.5 high x depth | across grain, light | cripples under | window (not modelled) |
| cripple over | vertical | 1.5 x depth | along grain | header | top plate |
| cripple under | vertical | 1.5 x depth | along grain | bottom plate | rough sill |
| top plate | horizontal | 1.5 high x depth | across grain | studs, kings, cripples over | second top plate |
| second top plate | horizontal | same | across grain | top plate | joists, rafters, trusses |

Material properties worth storing: `species`, `moisture` (19 or 15 at mill), `treated` (true/false). Strength values: leave empty until read from a standard.

`tools/stud_wall.js` draws a header as one solid box of the full wall depth. A lesson about built-up headers needs two plies and a spacer as separate parts.

## 3. Relations

| Relation | Test |
|---|---|
| `bears_on(A, B)` | A's bottom z equals B's top z within `touch`, and their plan footprints overlap with area > 0 |
| `bearing_area(A, B)` | area of that overlap |
| `beside(A, B)` | a pair of side faces touch within `touch`, with overlap in the other two axes |
| `nailed_to(A, B)` | **not geometry**. Infer "can be nailed" from `bears_on` or `beside`; real nails need their own records |
| `path(A)` | follow `bears_on` downward until a part marked ground; every branch must arrive |
| `opening` | a gap between two jacks, under a header, over a rough sill (window) or floor (door) |

`path` is the heart of the game: light up the parts a load passes through, and stop in red where it has nowhere to go. Do not compute how the load divides between supports.

## 4. Rules

| id | Rule | Kind |
|---|---|---|
| G1 | No two parts clash | geometry |
| G2 | Every part touches something below it, down to ground (nothing floats) | geometry |
| G3 | Each stud and king runs from bottom plate top to top plate bottom, in one piece | geometry |
| G4 | Stud centres sit on the o.c. grid (16 or 24) from one stated end, within `layout`; end studs excepted | geometry |
| G5 | No clear gap between stud centres exceeds the chosen o.c. outside an opening | geometry |
| G6 | Two top plates; their end joints are at least 24 in apart, measured along the wall | geometry |
| G7 | At a corner, the second top plate crosses onto the other wall | geometry |
| G8 | Each header end bears on a jack (bearing length along the wall 1.5 in per jack) | geometry |
| G9 | A king stud is beside each header end and touches it | geometry |
| G10 | Each jack runs from the bottom plate to the header underside and is beside a king or jack | geometry |
| G11 | A window has a rough sill between the jacks; cripples under it reach the bottom plate | geometry |
| G12 | Cripples over and under keep the stud grid | geometry |
| G13 | No bottom plate across a door opening | geometry |
| G14 | Header stands on edge: its height is greater than one ply's 1.5 in | geometry |
| G15 | All framing is flush with the wall faces within `line` | geometry |
| G16 | A point load from above has a stud or post directly under it, continued to ground | geometry |
| G17 | Sheet edges land on framing; 1/8 in gap between sheets | geometry (needs sheets modelled) |
| G18 | Concealed stud space has blocking at floor, ceiling and at most every 10 ft along | geometry for plates and blocks; which spaces count is words only |
| G19 | Notch and hole sizes within the limits in notes section 3 | geometry only if cuts are modelled; whether the wall is bearing is stated, not seen |
| G20 | Stud lengths match the set (for example 92.625 in) | geometry |
| W1 | Header depth and ply count fit the span and load | words only: table or engineer |
| W2 | Number of jacks and kings | words only: table (the game may check "at least one") |
| W3 | Nail size, count and spacing | words only: fastening table |
| W4 | Bottom plate on concrete is treated, with sill seal and anchors | words only (geometry only if bolts are modelled) |
| W5 | Wall is braced; sheathing and nailing meet the bracing rules | words only; "has a sheet or diagonal" is geometry |
| W6 | Crown faces one way; lumber is dry | words only |
| W7 | Shrinkage: show `0.0025 x cross-grain height x moisture change` | estimate from geometry plus stated moisture; label it an estimate |

## 5. Teach, or send to an engineer

**Teachable:** names of parts; which way load goes; grain direction; why jacks and kings; laps and stagger; layout; why a frame needs bracing; fire blocking; reading a mistake.

**Needs a table, an engineer or the local code:** any size chosen from a load or span; stud height over the usual range; openings near corners or very wide; point loads; bracing lengths; high wind or seismic areas; altering an existing wall. The game should say "this is checked by a table or an engineer" and not give a number.

## 6. Found while checking the existing tool

`node tools/stud_wall.js` with a length of 97 in or 97.5 in places a layout stud that overlaps the end stud (rule G1; at 97 in the two studs run 95.25 to 96.75 and 95.5 to 97). The layout loop in `tools/stud_wall.js` stops only at `length - T`, not `length - 2T`. Not changed here.
