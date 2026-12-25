# Wood stud walls: how they behave

For the lesson game and the 3-D engine. Gathered 2026-12-25. US practice, inches. Sizes, layers and fasteners are in [`../07_wood_construction/`](../07_wood_construction/notes.md) and are not repeated here.

**How far to trust it.** No page could be opened: the session's network settings refused every host tried (jlconline.com, finehomebuilding.com, awc.org, apawood.org, fpl.fs.usda.gov, codes.iccsafe.org, up.codes). **Every source below is a search result only.** Lines marked *(mechanics)* are general structural reasoning written here, with no source checked. It teaches; it does not replace a code check or an engineer.

## 1. Load paths *(mechanics unless cited)*

**Gravity.** Roof or floor -> rafters, trusses or joists -> top plates -> studs -> bottom (sill) plate -> floor or foundation -> footing -> ground. Every step needs something solid directly below. A heavy point load (a beam end, a girder truss) needs a post of its own, continued through the floor to the foundation [S14] [S15].

**Around an opening.** Load above -> top plates -> cripples over -> header -> jack studs -> bottom plate -> floor below. The king stud holds the header end upright and against turning; the header's weight sits on the jacks [S13] [S14]. The rough sill carries the window, not the wall above.

**Sideways (wind, earthquake).** A bare stud frame is a row of hinges and leans over (racks). Sheathing or a diagonal brace turns each panel into a stiff shear wall, which needs nails along its edges and anchorage to resist sliding and overturning [S9] [S10].

**Uplift.** Wind can pull a roof upward, so the path must also work in tension: straps, ties, sheathing nails, anchor bolts. Nails into end grain give little resistance to this [S3].

## 2. Why each member exists *(mechanics unless cited)*

| Member | What it does |
|---|---|
| Bottom (sole) plate | Sets the layout, gives stud ends something to nail to, spreads stud loads onto what is below. On concrete it must be treated or naturally durable wood [S11] |
| Stud | A slender column. Carries gravity; bends under wind on an exterior wall; backs sheathing and gypsum. The sheets stop it buckling the weak way |
| Top plate (lower) | Ties stud tops together |
| Second top plate | Laps the joints and corners of the lower one, making one continuous tie; shares load from framing that lands between studs [S5] [S6] |
| King stud | Full height beside an opening; holds the header and takes wind from the window or door [S13] |
| Jack (trimmer) stud | Shortened stud that carries the header end [S13] [S14] |
| Header | A beam across the opening. Depth and ply count come from code tables or an engineer |
| Rough sill | Bottom of a window opening; supports the unit and ties the cripples |
| Cripple over | Keeps the stud layout for nailing sheets; carries load to the header |
| Cripple under | Holds up the rough sill and keeps the layout |

## 3. Grain

- Wood is a bundle of fibres running along the trunk. Along the grain it is strong in compression; across the grain it is much softer and crushes. Douglas fir at 12% moisture: 3,780 psi compression **along** grain [S1]. The across-grain value was not confirmed, so no ratio is given.
- So a stud (grain vertical) rarely crushes. The **plate** under or over it (grain horizontal) is loaded across grain and often governs how much a stud or jack can deliver [S16].
- A longer bearing along the grain spreads load better. The US design standard raises the allowable value for short bearings away from member ends: Cb = (lb + 0.375) / lb for lb under 6 in [S17].
- A horizontal member in bending (header, joist) is strong standing on edge and weak laid flat: stiffness rises with the cube of depth, strength with its square, for a rectangle *(mechanics)*.
- A notch or hole removes fibres. For studs in exterior and bearing walls, search results give: notch up to 25% of width, bored hole up to 40%, or 60% if the stud is doubled (no more than two doubled studs in a row). Non-bearing: notch 40%, hole 60% [S8].

## 4. Moisture and shrinkage

- Water inside cell walls leaves below the **fibre saturation point**, about 25 to 30% moisture content. Only below it does wood shrink [S1] [S2].
- Green to oven dry, shrinkage along the grain is about 0.1 to 0.2%; across it is many times more, and tangential is about twice radial [S1] [S2]. A search summary gave coastal Douglas fir 4.8% radial, 7.6% tangential (exact page not identified).
- Design rule of thumb: **change = 0.0025 x cross-grain thickness x change in moisture %** [S4]. Example (arithmetic here): 4.5 in of plates drying from 19% to 12% loses about 0.08 in; add a 9.25 in rim joist and 13.75 in loses about 0.24 in.
- Studs barely shorten; stacked plates and joists do. Platform framing commonly moves 0.25 to 0.30 in per floor (shrinkage plus compression) [S4].
- Lumber also twists and bows as it dries. Framers sight each stud and face the crowns (bows) the same way; joists and rafters go crown up [S18].

## 5. Bearing and contact

- Load passes in compression through touching faces. A gap means the nails carry it until the gap closes; nails are not meant to carry a header [S18] *(and mechanics)*.
- Bearing area = overlap of the two faces. A 2x4 stud on a plate: 1.5 x 3.5 = 5.25 sq in.

## 6. Connections

- Nailing comes from IRC Table R602.3(1) [S3]; it varies by edition and place. Excerpts seen: plate to stud, 2-16d end nails; or toenails (several options, such as 3-16d box or 4-8d common); doubled studs face nailed (10d at 24 in o.c. in one draft); top plate to top plate 16d common at 16 in o.c. Do not teach a count as fact without the adopted table.
- Nail kinds: end nail (through the plate into stud end grain, weakest in pull-out), toenail (slanted), face nail (through one face into another).
- Treated wood needs fasteners rated for it [S11].

## 7. Top plates, corners, intersections

- End joints in the two top plates offset at least 24 in; lap at corners and at bearing partitions; joints need not land on studs [S5] [S6].
- A single top plate is allowed only with metal or wood ties at joints and framing stacked within about 1 in over studs [S5] [S7].
- Corners: two or three studs; partitions meet through ladder blocking, a post, or a plate with drywall clips [S7].

## 8. Sheathing, bracing

- Braced wall panels follow IRC R602.10: structural panels, let-in diagonal (about 45 to 60 degrees, bottom plate to top plate), portal frames beside wide openings, and others. Minimum lengths and spacing depend on wind and seismic category [S9] [S10].
- Leave a gap at panel edges or panels buckle (0.125 in, see 07 notes) [S19].

## 9. Fire blocking

- IRC R302.11: block concealed stud spaces vertically at ceiling and floor levels, and horizontally at intervals of not more than 10 ft; also at soffits, drop ceilings and stair stringers [S12]. Search summaries word the 10 ft rule differently (see Conflicts).
- 2x lumber is an accepted material, or two 1x layers with joints broken [S12]. Plates usually do the floor and ceiling job in platform framing *(mechanics)*.

## 10. Conflicts and gaps

- **Top plate splice:** "end joints offset at least 24 in" [S5]; a Seattle fastening schedule says "minimum 24 in lap **each side** of the end joint" [S3]; another article says the top piece should run at least 4 ft past a lower joint [S20].
- **Fibre saturation:** 25 to 30% in one source, about 30% in another [S1] [S2].
- **Fire blocking 10 ft:** one training slide reads as a vertical interval, other summaries as horizontal [S12].
- **King studs:** a forum answer gives 3 king and 3 jack studs for an 11 ft opening [S13b]; not checked against the table, so no count is given here.
- **Stud crown:** treated as important by one source, of less concern by another [S18].
- **Not confirmed:** across-grain compression by species; header spans, jack and king counts; nailing counts per edition; wood-to-grade clearance in the IRC (only California's 8 in and 6 in were seen); strap rules for notched top plates; R602.3.4 bottom plate and R602.7.4 non-bearing header text.

## Sources (all: search result only)

- S1 Wood Handbook figures: https://extension.okstate.edu/fact-sheets/strength-properties-of-wood-for-practical-applications , https://research.fs.usda.gov/download/treesearch/62244.pdf
- S2 https://web.mit.edu/parmstr/Public/NRCan/CanBldgDigests/cbd085_e.html
- S3 https://seattle.gov/documents/Departments/SDCI/Codes/SeattleResidentialCode/2018SRCChapter6.pdf , https://secure.in.gov/dhs/files/50.10-09_LeBrun_602.3_1__various.pdf , https://codelibrary.amlegal.com/codes/los_angeles/latest/lamc/0-0-0-220057 , https://www.jlconline.com/how-to/framing/q-a-nailing-studs_o/
- S4 https://www.woodworks.org/resources/accommodating-shrinkage-in-multi-story-wood-frame-projects/ , https://iibec.org/publication-post/iibec-technical-advisory-no-22-2021-wood-frame-shrinkage-and-associated-issues-with-building-performance/
- S5 https://finehomebuilding.com/project-guides/framing/the-evolution-of-top-plate-building-codes
- S6 https://humboldtcountynv.gov/DocumentCenter/View/3408/Wall-Framing-Drawing-5-19
- S7 https://basc.pnnl.gov/resource-guides/advanced-framing-insulated-corners , https://buildingscience.com/sites/default/files/document/bsi-030_advanced_framing_c.pdf
- S8 https://www.iccsafe.org/building-safety-journal/bsj-technical/codenotes-cutting-drilling-and-notching/
- S9 https://www.apawood.org/data/sites/1/documents/handouts/2018-IRC-wall-bracing-II-handout.pdf
- S10 https://basc.pnnl.gov/resource-guides/wall-bracing-hurricane-high-wind-and-seismic-resistance , https://www.jlconline.com/how-to/framing/wall-bracing-and-the-irc_o
- S11 https://www.jlconline.com/how-to/framing/is-treated-wood-always-required-for-sills_o , https://www.greenbuildingadvisor.com/article/pressure-treated-sill-plates-and-the-building-code
- S12 https://secure.in.gov/dhs/files/Section-302.11.pdf , https://finehomebuilding.com/2024/07/16/the-what-and-where-of-fireblocking , https://www.phila.gov/media/20251215104531/Fireblocking-Draftstopping-Webinar-12.12.25.pdf
- S13 https://www.jlconline.com/training-the-trades/framing-rough-openings_o
- S13b https://greenbuildingadvisor.com/question/number-of-king-studs-for-an-11-opening
- S14 https://www.jaspector.com/articles/wood-framing-best-practices/ (secondary; treat with care)
- S15 https://www.jlconline.com/how-to/framing/framing-flaws_o/
- S16 https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12516517 (a patent: illustration only), https://core.ac.uk/download/236632136.pdf
- S17 https://web.mst.edu/jthomas/classes/5260/problem/06/032/index.html
- S18 https://haselton-website-v2.pages.dev/guides/common-framing-mistakes (unknown author), https://f-cce-4355.fhm.r.tmbi.com/?p=181605
- S19 https://www.jlconline.com/how-to/framing/framing-red-flags_o/
- S20 https://www.familyhandyman.com/?p=181605
