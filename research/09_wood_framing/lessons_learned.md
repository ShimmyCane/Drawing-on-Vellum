# Common framing mistakes

For the lesson game. S numbers are the sources in [`notes.md`](notes.md); all are search results only. "Spot it" uses the rules in [`engine.md`](engine.md). Rows marked *(mechanics)* have no source that named the mistake.

| # | What it looks like | Why it is wrong | How a program spots it | Source |
|---|---|---|---|---|
| 1 | Header ends against kings, no jacks under it | The load hangs on nails | G8: header end has nothing under it | [S14] [S18] |
| 2 | Jack cut short, gap under the header or plate | No bearing until it crushes the gap shut | G2, G8: `gap` | [S14] *(mechanics)* |
| 3 | Header longer or shorter than the space between kings | A short header misses the king; a long one pushes it out | G1, G9 | *(mechanics)* |
| 4 | Header stands proud of the wall face | Wall surface is not flat for sheets | G15 | [S13] context *(mechanics)* |
| 5 | Both top plate joints in the same place | The wall has no tie there | G6 | [S5] [S6] |
| 6 | Top plates not lapped at a corner or partition | Walls can pull apart | G7 | [S5] [S20] |
| 7 | Beam or girder lands between studs or on one loose stud | Plate crushes or bends; load path breaks | G16 | [S15] |
| 8 | Post above a floor with only empty joist space below | Subfloor sinks | G16 carried through the floor | [S15] |
| 9 | Studs off the grid | Sheet edges miss studs; loads from above do not stack | G4, G12 | [S18] |
| 10 | Cripples missing or out of line | No nailing for sheets; header or sill unsupported | G11, G12 | *(mechanics)* |
| 11 | Stud in two pieces, stacked | A hinge halfway up the wall | G3 | [S15] context |
| 12 | Stud notched or bored deep for pipe or wire | Fibres cut where the column bends | G19 | [S8] |
| 13 | One or two nails, or a toenail shredding the stud end | Weak or split joint | words only (needs nail records) | [S15] |
| 14 | Studs crowned both ways | Wavy wall | words only | [S18] |
| 15 | Untreated plate on concrete | Rot | words only (material flag) | [S11] |
| 16 | Plain nails into treated plate | Corrosion | words only | [S11] |
| 17 | Anchor bolt under a jack or in a doorway | Bolt fights the framing; notching around it weakens the wall | geometry if bolts are modelled: G1 | [S18] |
| 18 | Sheathing panels tight together | They buckle as they take on moisture | G17 | [S19] |
| 19 | No bracing: no structural sheet or diagonal | The wall racks | W5: none present | [S9] [S10] |
| 20 | Missing fire blocking in tall or concealed spaces | Fire runs through the cavity | G18 | [S12] [S15] |
| 21 | Rough opening too small | The window or door will not fit | compare opening with the unit's stated rough opening | [S13] |
| 22 | Door bottom plate left across the opening | Trip edge; door will not fit | G13 (framers may nail it through and cut it out later) | *(mechanics)* |

For the game, start with 1, 2, 5, 7 and 9: each is visible in the boxes and teaches one idea (bearing, contact, tie, load path, layout).
