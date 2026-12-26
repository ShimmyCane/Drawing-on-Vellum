# Wood, deeper: the lessons in detail

2026-12-25. A plan. Built so far: 1.1, as level 7 of `game/` (`game/check.js`). Order and reasons: `strategy.md`.
Decided: the players are students; go deeper in wood before another material; no teacher features yet.
Assumed: they are new to construction. Say if they are architecture students.

The lesson wall is the one in `README.md`: 8' long, window 36" wide, studs at 16". Sizes are stated, never designed.

## How every lesson runs

1. **Look** (under a minute): one diagram, two sentences.
2. **Do**, with every answer checked from the model and explained.
3. **Explain back**: one question on why, with three answers. This catches guessing by trial and error.
4. **Again, changed**: the same idea on a different wall. Passing here is what counts as learned.

Stars: one for finishing, one for few wrong tries, one for "again, changed" with no hint. All kept on the device.

## Unit 1. Judge a wall

### 1.1 Check the AI's wall
- **Idea:** a drawing that looks complete can still be wrong. Whoever directs the AI is responsible for it.
- **Do:** a wall arrives as "proposed" pieces. Tap each suspect piece and choose a reason from a short list. Then accept the wall or send it back.
- **Rounds:** one fault; two faults; three; one wall with **no** fault.
- **Faults:** jack short, king short, header low, cripple off the marks (all exist), plus a missing jack and a sill at the wrong height.
- **Checked by:** `wallcheck.check` on the proposal. A score for faults found, less for sound pieces accused.
- **Explain back:** "Why is a short jack worse than it looks?"
- **Needs:** two new faults in `wallcheck.mistakes`; marking with a reason. No live AI.

## Unit 2. Follow the load

### 2.1 Where does it go
- **Idea:** weight travels down through parts that sit on each other. An opening makes it go around.
- **Do:** a weight sits on the top plate above the window. Tap the parts in order until the floor.
- **Path:** top plates, cripple over, header, jack, bottom plate, floor.
- **Checked by:** a new relation, **bears on**: one part's bottom meets another's top and their footprints overlap.
- **Say plainly:** the game shows the route, not how much goes each way.

### 2.2 Take it away
- **Do:** guess what loses support, then remove the piece and see it turn red.
- **Rounds:** a common stud; a cripple under the sill; one jack; the header.
- **Note:** with one jack gone the header still rests on the other. The rule must test **each end**, not only "has something under it".
- **Again, changed:** the doorway.

## Unit 3. Set out and cut

### 3.1 Nominal and actual
- **Idea:** a 2x4 measures 1 1/2" by 3 1/2".
- **Do:** pick the real section for 2x4, 2x6, 2x8. Then find the stud length for this wall.
- **Numbers:** three 1 1/2" plates and a 92 5/8" precut stud make 97 1/8".

### 3.2 Lay out the studs
- **Idea:** marks run from one end, so sheet edges fall on stud centres.
- **Do:** place studs on a bare bottom plate at 16", then at 24".
- **Common mistake to catch:** measuring 16" from the last stud's face, which drifts 3/4" or more.
- **Checked by:** stud centres against `wall.marks`.

### 3.3 Break the plate joints
- **Idea:** two top plates tie the wall only if their joints are apart.
- **Do:** make a 14' double top plate from boards.
- **Checked by:** end joints at least 24" apart. Sources word this differently (`../../research/09_wood_framing/notes.md`); confirm before it ships.
- **Needs:** a plate made of more than one board.

## Unit 4. Skin and brace

### 4.1 Sheets
- **Do:** place 4x8 sheets on the frame with a 1/8" gap, every edge on a stud or plate. Cut out the window.
- **See it:** sheets are see-through, so the studs behind show.
- **Needs:** a sheet part; an "edge lands on framing" rule.

### 4.2 Why it does not fold
- **Do:** push the top of a bare frame and watch it lean. Add a sheet, then push again.
- **Say plainly:** a picture of the idea. No forces, no bracing lengths; those come from the code or an engineer.

## Unit 5. Walls that meet

### 5.1 The corner
- **Idea:** the corner needs to hold both walls and give the inside finish something to fix to.
- **Do:** place corner studs for two walls, then lap the second top plate across the joint. Seen in plan.
- **Checked by:** the walls touch over their height; a face exists for each inside surface; one plate crosses.
- **Rounds:** three-stud corner; a two-stud corner with a backing board. Both pass.

### 5.2 A wall that tees in
- **Do:** add backing where an inner wall meets the outer one.

## What the engine gains

| Addition | First used | Later used by |
|---|---|---|
| `core/support.js`: bears on, path to ground, unsupported ends | 2.1 | floors, roof, any "will it stand" |
| Reason-marking on a proposed part | 1.1 | comparing details, reviewing an AI's drawing |
| Studs and plates placed by hand on a bare wall | 3.2 | corners, rooms |
| Boards with ends (a part split in two) | 3.3 | sheathing layout |
| Sheet parts and edge rule | 4.1 | floors, roofs |
| Two walls in one lesson | 5.1 | one room |

## Build order

| Step | Lessons | Why this order |
|---|---|---|
| 1 | 1.1 | cheapest, and the most different from other teaching games |
| 2 | 2.1, 2.2 | the support relation |
| 3 | 3.1, 3.2 | names become measurements |
| 4 | 5.1 | first two-wall lesson |
| 5 | 3.3, 4.1, 4.2, 5.2 | need boards and sheets |

Build each on the game page (`../../game/`) first. Move it into the app once a student has played it.

## Without a teacher

The game has to do the teacher's job: say why on every wrong try, offer a hint after two, and end each lesson with what was learned in two lines.
Ask one student to play while you watch, after step 1.
