# Skybound — Content

**Date:** 2026-12-01 · Companion to `01-game-design.md` (version 3)

What is in the game now. The data itself is in `packages/content/src/` and is the source of truth for every quantity; this document describes it and says what is planned next. Display names follow the sky naming in the design document; identifiers in code are unchanged.

---

## 1. Goods

| Good (id) | Made by | From | Needs ground | Used for |
|---|---|---|---|---|
| Driftwood | Drift Net | — | — | Building, Cloudbank, Condenser input |
| Water | Condenser | Driftwood | — | Everyone; Sky Garden input; scouting |
| Berries | Sky Garden | Water | Fertile Soil | Everyone; scouting; landing kits |
| Ore | Ore Collector | — | Ore Vein | Smelter input |
| Ingots | Smelter | Ore | — | Rockfall, Riggery input |
| Mistcotton (`cotton`) | Cotton Field | — | Mist Meadow | Loom input |
| Sailcloth (`cloth`) | Loom | Mistcotton | — | Riggers; Stormwall; Mooring, Crow's Nest |
| Rigging (`tools`) | Riggery | Ingots | — | Stormwall; Shipyard; Windwright promotion |
| Amber (`resin`) | Amber Tap | — | Amber Grove | Lampworks input |
| Lanterns (`lamps`) | Lampworks (Riggers) | Amber, Ingots | — | Windwrights; Shipyard |
| Skygrain (`grain`) | Grain Terrace | Water | Terrace | Bakehouse input |
| Flatbread (`bread`) | Bakehouse | Skygrain, Water | — | Windwrights |

## 2. Buildings

| Building (id) | Kind | Staffed by | Notes |
|---|---|---|---|
| Drift Net | Extractor | Drifters | Anywhere |
| Condenser | Processor | Drifters | Level 3: uses 25% fewer Driftwood |
| Sky Garden | Extractor | Drifters | Fertile Soil |
| Roost (`dwelling`) | Housing | — | Houses one tier; can be promoted |
| Hold (`warehouse`) | Storage | Drifters | Raises every cap on its island |
| Ore Collector | Extractor | Drifters | Ore Vein |
| Smelter | Processor | Drifters | Level 3: uses 25% less Ore |
| Cotton Field | Extractor | Drifters | Mist Meadow |
| Loom | Processor | Riggers | Level 3: uses 25% less Mistcotton |
| Riggery (`workshop`) | Processor | Riggers | Level 3: makes 25% more |
| Mooring (`tradingPost`) | Utility | Riggers | Swap goods at a loss; better with level |
| Crow's Nest (`observatory`) | Utility | Riggers | Shows what blockers hide further in |
| Skydock (`dock`) | Utility | Drifters | Lets ships be built. Must not need Riggers: see below |

Every building can be built on every island. What an island can do is decided by its ground.

**Why the Skydock is staffed by Drifters.** Riggers need Sailcloth; Sailcloth needs Mistcotton; Mistcotton grows only on another island. If reaching another island needed Riggers, nobody could ever leave home. Content validation checks this.

### Fittings

On top of the prices above:

| What | Also needs |
|---|---|
| Upgrade to level 3 | 10 Ingots |
| Upgrade to level 4 | 40 Ingots |
| Second ship | 40 Ingots |
| Third ship | 60 Ingots, 40 Sailcloth |
| Every ship after | 80 Ingots, 60 Sailcloth, 30 Rigging |
| Sails for Iron Ridge | 400 Driftwood, 150 Ingots, from its own stock |
| Sails for Mist Meadow | 500 Driftwood, 150 Sailcloth, from its own stock |

### Time between islands

| What | How long |
|---|---|
| Building a ship | 1 hour |
| Travel, per unit of distance, one way | 7m 30s (twice that while either Keelstone is unrigged) |
| An island under sail, per unit of distance | 8 hours |
| Landing kit for Iron Ridge | 350 Driftwood, 170 Water, 120 Berries |
| Landing kit for Mist Meadow | 600 Driftwood, 250 Water, 200 Berries, 300 Ingots |

Tuned against the world bot (`npm run balance:world`), which plays without a break and knows the map: it lands on Iron Ridge at about 2 hours, on Mist Meadow at about 5, joins Iron Ridge at about 18 and Mist Meadow at about 44. A person will be slower. Leaving home early and building up first end within a few percent of each other.

## 3. Islands

| Island | Where | Ground | Good for | Blocker cost | Keelstone asks for |
|---|---|---|---|---|---|
| **Homestead** (home) | — | 5 Fertile Soil | People: room and food. No Ore, no Mist Meadow | ×1 | Water, Berries |
| **Iron Ridge** | East, near | 5 Ore Veins, 1 Fertile Soil | Metal. A mining camp can feed itself; a town cannot | ×2 | Ingots, Water |
| **Mist Meadow** | North, further | 5 Mist Meadow, 1 Fertile Soil | Mistcotton, so Sailcloth, so Riggers | ×2.5 | Mistcotton, Sailcloth |
| **Amber Hollow** | South, further | 5 Amber Groves, 1 Fertile Soil | Amber, so Lanterns, so Windwrights | ×2.5 | Amber, Lanterns, Water |
| **Windrow Terraces** | West, far | 6 Terraces, 1 Fertile Soil | Skygrain, so Flatbread, so more than twenty Windwrights | ×3 | Skygrain, Flatbread, Water |
| **Farhaven** | North, beyond: needs a Shipyard to find | 9 by 9, some of every ground | Room. The largest island there is | ×4 | Lanterns, Flatbread, Rigging |

Mist Meadow's Keelstone is behind Stormwall, which costs Rigging and Sailcloth: rigging it needs metal from Iron Ridge as well as its own cloth.

Amber Hollow's Keelstone is behind Rockfall; Windrow Terraces' is behind Stormwall. Their landing kits need Sailcloth, and the Terraces' needs Rigging too, so each island opens the way to the next.

A Shipyard (Windwrights; 400 Driftwood, 40 Rigging, 20 Lanterns) multiplies what every ship carries by 1.5, 2, 2.5 and 3 at levels 1 to 4, and trip times by 0.85, 0.7, 0.6 and 0.5.

Milestones pay when claimed on the World screen: goods landed at home, or another crew.

## 4. Blockers

| Blocker | Cost | Base time | Found on |
|---|---|---|---|
| Cloudbank | Driftwood | 10 s | Everywhere |
| Thick Cloudbank | Driftwood, Water | 30 s | Everywhere |
| Overgrowth | Water | 40 s | Over Fertile Soil and Mist Meadow |
| Rockfall | Ingots | 60 s | Iron Ridge, over Ore Veins |
| Stormwall | Rigging, Sailcloth | 90 s | Mist Meadow, around the Keelstone |

## 5. Milestones

10 and 30 Drifters; 4, 12 and 30 Riggers. They are shown in the World screen. They pay nothing yet.

## 6. Next content

In rough order:

1. **Rewards for milestones.** The likely home for what used to be Knowledge.
2. **More sky.** Islands to the south and west; at least one far island worth a long scouting trip.
3. **Windwrights:** the third tier, Lamp Oil, and a Shipyard that makes better ships.
4. **A reason for the Mooring and Crow's Nest** beyond what they do now.
5. **Expedition islands:** temporary, self-contained, timed.

Tinker's Reach and Drift Market from the earlier five-island set were removed. Their ideas (Stormwall gating, an island that cannot supply itself) are folded into the islands above.
