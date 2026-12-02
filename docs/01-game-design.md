# Skybound — Game Design

**Version:** 2.0 · **Date:** 2026-12-01 · **Status:** Proposed, not yet validated by a playable prototype

This replaces `skybound-game-design-doc.md` (v0.1, concept phase). That file is kept for history. Where the two disagree, this one wins.

---

## 1. The game in one paragraph

Skybound is a merge-idle strategy game for phones. You settle a chain of floating islands. Each island starts buried under blockers; you build production chains to feed your citizens, merge buildings to fit more into a small grid, and decide which blockers to break through on the way to the island's Beacon. Lighting the Beacon completes the island and earns permanent progress. Every few days a timed Expedition puts everyone on the same fresh island to compete on a leaderboard.

## 2. Who it is for

The first player is the author: someone who plays Gold and Goblins daily and spends in its competitive events, and whose other favourite games are Anno 1800 and Civilization. The design takes one thing from each:

| Source | What Skybound takes | Where it shows up |
|---|---|---|
| Gold and Goblins | The session loop: merge, clear, push forward, leave. Timed competitive events. | Core loop, Expeditions |
| Anno 1800 | Production chains that exist to satisfy tiers of citizens. | Economy, citizen needs, promotion |
| Civilization | A long arc of eras, a tech tree, leaders with a strength and a weakness. | Meta progression |

The original design leaned on Crusader Kings for a dynasty simulation. That is cut down to leaders (section 8). Aging, marriage, children and relationships are out of scope.

## 3. Pillars

1. **Every session contains a real decision.** Merge or keep. This blocker or that one. Grow the economy or cash in now. If an option is always right, it is a chore, not a decision, and it gets redesigned. `02-strategy-and-balance.md` is the specification for this pillar.
2. **Merging is what your hands do.** Drag one building onto its twin. It must feel good with no reward attached.
3. **Chains have a purpose.** Goods are made because citizens need them, blockers cost them, or the Beacon demands them. Nothing is produced only to make a number bigger.
4. **Time away is progress.** The island keeps working while the app is closed. Coming back means collecting and choosing, never repairing damage.
5. **Events are the peak.** The main game teaches the systems; Expeditions are where mastery is tested against other people.

## 4. Glossary

| Term | Meaning |
|---|---|
| **Island** | One level. A grid of tiles with its own buildings, goods and citizens. Starts mostly blocked. |
| **Run** | One playthrough of an island, from landing to lighting the Beacon. Expeditions are runs too. |
| **Tile** | A grid square: Open, Blocked, or a Node. |
| **Node** | A special tile that some extractors require: Ore Vein, Fertile Soil. |
| **Blocker** | An obstacle covering a tile. Costs goods and crew time to clear. |
| **Crew** | The team that clears blockers. One crew clears one blocker at a time. |
| **Building** | Placed on an open tile. Levels 1–4. Two identical buildings of the same level merge into one of the next level. |
| **Goods** | Anything produced and stored: Wisps, Water, Berries, Ore, Ingots, Cotton, Cloth, Tools. Stored island-wide. |
| **Wisps** | The base good and the main building currency on an island. |
| **Citizens** | Residents of Dwellings, in tiers (Settlers, Artisans, Engineers). They consume goods and supply Workforce. |
| **Workforce** | Staffing capacity supplied by citizens, per tier. Buildings need it to run at full speed. |
| **Beacon** | The island's goal. A multi-stage project that consumes goods. Lighting it completes the island. |
| **Knowledge** | Permanent currency earned by completing islands. Spent on the Tech Tree. |
| **Renown** | Permanent account progress. Gates eras and Expedition tiers. |
| **Relic** | A permanent collectible with a passive effect. Three can be equipped per run. |
| **Leader** | Chosen once per era. One strength, one drawback. |
| **Era** | A set of islands with a shared theme and a capstone. |
| **Expedition** | A timed competitive event on a temporary island. |
| **Aether** | Premium currency (see `04-events-and-monetization.md`). |
| **Drift Crate** | A small bonus that arrives about every 90 seconds, only while the app is open, one at a time. |

## 5. Core loop

### One session (two to ten minutes)

1. Open the app. See what was produced while away and collect it.
2. Look at the frontier: which blockers can be reached, what is behind them, what they cost.
3. Spend: build, merge, promote a Dwelling, start a clear, or deliver to the Beacon.
4. Rearrange if a merge or a new tile opened a better layout.
5. Set the island up for the time away (what will fill, what will run dry), and leave.

### One island (minutes for the first, days of check-ins later)

```
Land with a few open tiles
  → build the first chain → citizens arrive → workforce grows
  → clear blockers → find nodes, relic chests, more space
  → space runs out → merge
  → new chain becomes necessary → citizens promoted
  → Beacon stages delivered → island complete
  → choose tech → next island
```

### The long arc

Islands are grouped into eras. Each era adds goods, a citizen tier and a mechanic, and ends with a larger capstone island. Finishing an era means choosing a new leader. Power grows through tech and relics, which is what makes later islands (with much larger requirements) reachable.

## 6. Island rules

### Grid and tiles

- Islands are square grids, 7×7 early and up to 9×9 for capstones.
- A new island has a small open area (about 5 to 8 tiles). Everything else is blocked.
- Buildings can be moved to any empty open tile at no cost by dragging. Layout is a puzzle, not a tax.

### Blockers

- Only blockers touching an open tile can be cleared. This is the **frontier**, and it is what makes route planning matter.
- Each blocker shows its cost and clear time. What is behind it is hinted, not hidden: an icon for a Node, a chest, or part of the path to the Beacon; plain blockers show nothing.
- Clearing needs a free crew. An island starts with one crew. More come from tech, leaders and relics.
- Blocker families use different goods, so the economy you build decides what you can clear cheaply:

| Family | Typical cost | Notes |
|---|---|---|
| Cloudbank | Wisps | Cheap, fast. Early game. |
| Overgrowth | Water, Berries | Often hides Fertile Soil. |
| Rockfall | Ingots | Often hides Ore Veins. |
| Ruin | Mixed goods | Always contains a relic chest. Slow. |
| Stormwall | Tools, Cloth | Gates the inner island and the Beacon. |

### Buildings

Four kinds:

- **Extractors** make raw goods. Some require a Node (Ore Collector on an Ore Vein, Cotton Field and Sky Garden on Fertile Soil). Wisp Collectors go anywhere.
- **Processors** turn goods into other goods (Condenser, Smelter, Loom, Workshop).
- **Dwellings** house citizens.
- **Utility** buildings do something else: Warehouse (storage caps), Trading Post (convert surplus at a poor rate), Observatory (see what is behind non-frontier blockers).

Every building needs Workforce. Understaffed buildings run proportionally slower.

### Merging

- Two buildings of the same type and level merge into one of the next level, up to level 4.
- The result sits on the tile you drop onto. Which one you drag matters for layout.
- Merging cannot be undone.
- A merged building produces less than the two it replaced and needs the same workers, but uses one tile. Merging buys space and nothing else. The exact numbers and why they are shaped that way are in `02-strategy-and-balance.md`.
- Producing buildings can be switched off and on.
- Level 3 unlocks a building's advanced recipe. Level 4 adds an aura that boosts neighbours.

### Citizens

- A Dwelling houses citizens of one tier. Citizens move in while the tier's needs are being met.
- Each tier consumes a fixed set of goods per head and supplies Workforce of that tier.
- **Promotion:** a Dwelling whose needs are fully met can be promoted to the next tier. The new tier needs more goods and supplies the Workforce that advanced buildings require. Promotion is a choice with a cost: the lower-tier Workforce it used to supply is gone.
- If needs go unmet, citizens stop arriving and Workforce drops in proportion. Citizens only leave while the app is open; time away never shrinks the population.

### The Beacon

- Sits behind the deepest blockers.
- Has stages, each asking for a delivery of goods. Later stages ask for the island's most advanced goods.
- Delivering is a decision: goods given to the Beacon are not available for buildings or blockers.
- Lighting the final stage completes the island. Optional objectives (clear every blocker, finish under a time, reach a population) add rewards for players who stay longer.

## 7. Idle rules

- Production runs while the app is closed, up to an offline cap (8 hours to start; extendable by tech).
- Storage caps stop accumulation, so what you set up before leaving matters.
- Crews keep clearing while away. A finished clear waits for you; it does not start the next one.
- Returning shows a summary: goods gained, clears finished, what stalled and why.

### Drift Crates: a reward for staying

Idle progress rewards leaving. Drift Crates reward the opposite, and are taken directly from the cannon in Gold and Goblins.

- While the app is open, a crate drifts in on a balloon about every 90 seconds and lands on the island.
- Only one crate can be waiting. The timer for the next one does not start until the current crate is opened.
- The timer does not run while the app is closed. Crates are never part of offline progress.
- Opening a crate is a tap. It gives a small, immediately useful reward scaled to the island: a burst of the good you are shortest of, a few minutes off the current clear, or a short production boost. Rarely, a little Aether.
- Crates must stay small next to real decisions. They are a reason to keep the app open while planning, not a way to progress.

## 8. Meta progression

### Eras

| Era | Theme | Adds |
|---|---|---|
| 1. Survival | One clan, first islands | Core chains, Settlers and Artisans, blockers, relics |
| 2. Expansion | A network of islands | Airship supply routes from completed islands, Engineers, timber and lantern chains |
| 3. Foundation | A civilisation forming | Grand projects, a third crew type |
| 4. Ascendancy | Thriving nation | Luxury goods |
| 5. Dominion | Sky empire | Aether technology |

Launch scope is Era 1 complete and Era 2 playable. Eras 3 to 5 are post-launch content.

### Tech Tree

Knowledge buys permanent upgrades in three branches. There is never enough Knowledge to take everything at the current tier, so the order is a choice.

- **Industry:** production, storage, cheaper buildings.
- **Society:** citizen needs, workforce, promotion.
- **Exploration:** crews, clear speed, blocker costs, offline cap.

### Relics

Found in Ruin chests and earned in Expeditions. Each has one passive effect and levels up from duplicates. Three are equipped per run, chosen before landing. Relics are the only permanent power that applies inside Expeditions.

### Leaders

At the start of each era, pick one of three offered leaders. Each has one strength and one drawback that last the whole era. The choice should change how you play, not just add a percentage.

## 9. Expeditions

A temporary island, the same for everyone, lasting about three days. Everyone starts from zero. Players are grouped into brackets and ranked by goods delivered to the Expedition's objective. Full detail is in `04-events-and-monetization.md`.

## 10. Theme and presentation

Unchanged from the original concept: the surface world is gone and the Skyward Clans live on floating islands. Warm and hopeful, not grim. Wooden platforms, brass, rope bridges, airships with sails, drifting cloud.

Presentation rules that follow from the pillars:

- Blockers must be readable at a glance: family, cost and hint.
- A building's level must be visible without tapping it.
- Goods should be seen moving. Short animations from producer to consumer are enough.
- The return summary is the most-seen screen in the game and deserves the most polish.

## 11. What is out of scope

- Dynasty simulation: aging, marriage, children, relationships, council seats.
- Merging goods or citizens. Only buildings merge.
- Narrative choice events.
- Real-time multiplayer, clans, chat. (Clans are a possible post-launch feature.)
- Daily and weekly quests, fluctuating trade rates and timed citizen expeditions as they exist in the current code. See `05-technical-architecture.md` for what happens to each.
