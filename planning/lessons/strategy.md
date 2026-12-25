# Strategy: the lessons after the first ones

2026-12-25. A plan to pick from. Nothing here is built.
Built so far: name the parts, frame a window, frame a doorway, a wider window, find the mistake, fix the wall, five reference walls.

## The idea

Each unit moves the student one step up, on the same model:

**Recognise → Assemble → Follow the load → Diagnose → Decide → Draw → Coordinate**

So far the lessons cover the first two and part of diagnosis. Three rules for choosing a lesson:

1. The program can check the answer from the geometry. If it cannot, it is a reading card, not a level.
2. One new idea each.
3. It adds something the engine keeps (a part, a relation, a rule), so later lessons get cheaper.

## Before any new lesson

- Watch one real beginner play levels 1 to 3 on an iPad. Where they stall decides more than this page does.
- Make thin pieces easy to tap in the app's own lessons.
- Have someone who frames walls read the words. The research behind them is unverified.

## Units, in order

Size is relative engine work: **S** words and screens on what exists, **M** a new rule or two, **L** a new kind of structure.
G numbers are rules in `../../research/09_wood_framing/engine.md`.

### A. Finish the wall

| Lesson | The student | Checked by | Needs | Size |
|---|---|---|---|---|
| Where does the load go | taps the path from a weight on the plate to the floor, around the window | G2, each part bears on the next | "bears on" worked out from the boxes; arrows | M |
| Take it away | removes one piece and sees what loses support, in red | the same relation | little, after the one above | S |
| A 2x4 is not 2 by 4 | picks the real size; cuts studs for an 8' and a 9' wall | G20 | a choose-a-length control | S |
| Lay out the studs | marks studs on the bottom plate from one end, 16" then 24" | G4, G5 | placing studs, not only opening pieces | S |
| Both plate joints | places the two top plates from short boards, joints apart | G6 | plates made of boards | M |

### B. The wall in a building

| Lesson | The student | Checked by | Needs | Size |
|---|---|---|---|---|
| Sheathing | places 4x8 sheets so every edge lands on framing, with a gap | G17 | sheets as parts, drawn see-through | M |
| Why it does not fold | pushes a bare frame sideways, then adds a sheet or brace | a sheet or diagonal is there (W5) | a simple racking picture, no numbers | M |
| The corner | frames where two walls meet; laps the top plates | G7 | two walls in one lesson (`wall.js` already runs a wall either way) | M |
| A wall that tees in | adds backing for drywall | a face to fix to on each side | after the corner | S |
| Layers | orders sheathing, barrier, cladding, insulation, gypsum on a section | order of parts | layer parts and hatches from the model | L |

### C. Read, draw and judge

| Lesson | The student | Checked by | Needs | Size |
|---|---|---|---|---|
| Match the drawing to the model | picks which section was cut where | the model's own cut | little: sections exist | S |
| Dimension the opening | adds the rough opening sizes to the elevation | the values against the assignment | reading the app's dimension items | M |
| Two details, which is better | marks the differences between two walls | a part-by-part comparison | side by side view; marking | M |
| Check the AI's wall | gets a proposed wall with hidden faults; accepts or refuses each | the wall rules on the proposal | the accept step exists; a set of faulty proposals | S |

"Check the AI's wall" is the closest to the aim of teaching people to direct AI, and it is cheap. It does not need a live AI.

### D. Further out

| Track | First lesson | Needs | Size |
|---|---|---|---|
| Floor | joists on a sill, then a stair opening | joists, hangers, a floor layout like `wall.js` | L |
| Roof | a rafter and its birdsmouth | notched parts; the model has only boxes, rods and the like | L |
| One room | four walls, a door, a window, from a plan | corners first | L |
| CMU wall | coursing and a lintel | `tools/cmu_wall.js` and `research/08_cmu_construction` to start from | M |

## Recommended next three

1. **Check the AI's wall.** Small, and it shows what this game is that others are not.
2. **Where does the load go**, with **Take it away**. It turns memorised names into understanding, and its "bears on" relation is used by nearly every later rule.
3. **The corner.** The first lesson with two walls, and the step toward a room.

## Not a lesson yet

Header sizing, nail schedules, bracing lengths, notch limits in bearing walls. These depend on code tables and loads. A card says who decides them; the game gives no number.

## To decide

1. Who are the students: beginners with no building background, or architecture students?
2. Go deeper in wood first, or show a second material (CMU) early?
3. Does a lesson need to report to a teacher? That means student accounts, which is a separate piece of work.
