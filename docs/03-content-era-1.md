# Skybound — Era 1 Content

**Date:** 2026-12-01 · Companion to `01-game-design.md` and `02-strategy-and-balance.md`

The content needed for a complete first era. Names reuse what already exists in `apps/mobile/src/config/` where possible. All quantities are starting values for tuning.

---

## 1. Goods

| Good | Made by | From | Used for |
|---|---|---|---|
| Wisps | Wisp Collector | — | Building costs, Cloudbank blockers, Condenser input |
| Water | Condenser | Wisps | Settler need, Sky Garden input |
| Berries | Sky Garden | Water (needs Fertile Soil) | Settler need |
| Ore | Ore Collector | — (needs Ore Vein) | Smelter input |
| Ingots | Smelter | Ore | Rockfall blockers, building costs, Workshop input |
| Cotton | Cotton Field | — (needs Fertile Soil) | Loom input |
| Cloth | Loom | Cotton | Artisan need, Stormwall blockers |
| Tools | Workshop | Ingots | Stormwall blockers, Beacon stages |

Advanced recipes (building level 3):

| Building | Advanced recipe |
|---|---|
| Condenser | Uses 25% fewer Wisps per Water |
| Smelter | Steel: 3 Ingots → 1 Steel (capstone Beacon good) |
| Loom | Sailcloth: 3 Cloth → 1 Sailcloth (capstone Beacon good) |
| Workshop | Fine Tools: counts double for Stormwall costs |

## 2. Buildings

| Building | Kind | Workforce tier | Placement | Status in current code |
|---|---|---|---|---|
| Wisp Collector | Extractor | Settler | Any | Exists |
| Condenser | Processor | Settler | Any | Exists |
| Sky Garden | Extractor | Settler | Fertile Soil | Exists as `farm` |
| Dwelling | Dwelling | — | Any | Exists; needs tiers and capacity |
| Warehouse | Utility | Settler | Any | Exists as `storage` |
| Ore Collector | Extractor | Settler | Ore Vein | Exists; needs Node rule |
| Smelter | Processor | Settler | Any | Exists |
| Cotton Field | Extractor | Settler | Fertile Soil | Exists; needs Node rule |
| Loom | Processor | Artisan | Any | Exists |
| Workshop | Processor | Artisan | Any | Placeholder; needs recipe |
| Trading Post | Utility | Artisan | Any | Exists; simplify to fixed rates |
| Observatory | Utility | Artisan | Any | Exists; change from Knowledge income to blocker scouting |

The Airship Dock moves to Era 2.

## 3. Islands

| # | Island | Grid | Teaches | New this island | Beacon asks for |
|---|---|---|---|---|---|
| 1 | Homestead | 7×7 | Build, merge, clear, deliver | Wisps, Water, Berries, Settlers, Cloudbank, Overgrowth, Warehouse | Water, Berries |
| 2 | Iron Ridge | 7×7 | Choosing between blockers | Ore, Ingots, Ore Veins, Rockfall | Ingots |
| 3 | Cotton Fields | 7×7 | Promotion | Cotton, Cloth, Artisans, Ruins and relics | Cloth, Berries |
| 4 | Tinker's Reach | 8×8 | Level 3 recipes | Workshop, Tools, Stormwall | Tools, Ingots |
| 5 | Drift Market | 8×8 | Trade or build | Trading Post, Observatory; scarce nodes | Mixed |
| 6 | The Skyspire (capstone) | 9×9 | Everything together | Steel, Sailcloth, five-stage Beacon | Steel, Sailcloth, Tools |

Homestead and Iron Ridge are built and playable (M1). Their layouts and numbers are in `packages/content/src/islands/`, and the shared tables in `packages/content/src/defs.ts` are now the source of truth for every quantity; the figures in this document were the starting guesses.

Design notes:

- **Homestead** is the tutorial. Its first merge should happen within two minutes and its first blocker choice within five.
- **Iron Ridge** is the first island where the frontier offers three blockers of two families. It exists to make D2 real.
- **Cotton Fields** has too little Fertile Soil for both food and cotton at level 1. It exists to make D1 real.
- **Drift Market** has too few nodes to be self-sufficient. The player must trade surplus at a loss or dig deep for nodes.
- **The Skyspire** needs all chains and both tiers at once on a grid that cannot hold them unmerged.

## 4. Blockers

| Blocker | Cost | Base clear time | May hide |
|---|---|---|---|
| Cloudbank | Wisps | 10 s | Open tile |
| Thick Cloudbank | Wisps, Water | 2 min | Open tile |
| Overgrowth | Water, Berries | 5 min | Fertile Soil |
| Rockfall | Ingots | 10 min | Ore Vein |
| Ruin | Ingots, Cloth | 45 min | Relic chest (always) |
| Stormwall | Tools, Cloth | 30 min | Beacon path |

Costs and times are multiplied by the blocker's ring (distance from the landing area) and the island's index.

## 5. Tech Tree (Era 1 tiers)

Knowledge per island is enough for roughly two of the three techs at each tier.

| Tier | Industry | Society | Exploration |
|---|---|---|---|
| 1 | Advanced Wisp Collection: Wisp Collectors +25% | Welcoming Skies: citizens arrive 25% faster | Quick Hands: clear times −15% |
| 2 | Deep Vaults: storage +25% | Shared Tables: citizen needs −10% | Second Crew |
| 3 | Master Production: processors +15% | Skilled Trades: promotion costs −30% | Surveyor: blocker costs −10% |
| 4 | Thrifty Builders: rising prices grow 12% per purchase, not 15% | Full Houses: Dwelling capacity +1 per level | Long Watch: offline cap 8 h → 12 h |

Existing research in `config/research.ts` maps onto the Industry column. Weather techs are dropped.

## 6. Relics

Twelve at launch. Effects at level 1; each level adds about half the base effect.

| Relic | Rarity | Effect |
|---|---|---|
| Sky Compass | Common | Clear times −8% |
| Ancient Map | Common | Blocker hints visible one tile further |
| Explorer's Charm | Common | Starting open area +1 tile |
| Storm Glass | Common | Stormwall costs −10% |
| Brass Kettle | Common | Water output +10% |
| Seed Vault | Common | Berries and Cotton output +10% |
| Founder's Ledger | Rare | Rising prices start one purchase later |
| Weaver's Shuttle | Rare | Looms need one less Workforce |
| Deep Lantern | Rare | Ore Veins give +15% |
| Cartographer's Table | Rare | Start with a second crew for the first hour |
| Keystone | Epic | Level 4 aura +15%, not +10% |
| Windcaller's Horn | Epic | First merge of each building type costs no output for an hour |

The first four exist in `config/expeditions.ts` as artifacts and are reused.

## 7. Leaders

Six in the Era 1 and 2 pool. Three are offered at each era start.

| Leader | Strength | Drawback |
|---|---|---|
| The Visionary | Knowledge from islands +25% | Buildings cost 10% more |
| The Survivor | Start each island with a Dwelling and extra Water | Clear times +15% |
| The Captain | One extra crew | Storage caps −20% |
| The Quartermaster | Storage +40% | Citizens arrive 20% slower |
| The Stoneshaper | Rockfall and Ruin costs −30% | Cloudbank and Overgrowth costs +30% |
| The Weaver | Artisans need 25% less Cloth | Settlers need 15% more Water |

## 8. Era 2 outline (not specified in detail)

- **Mechanic:** completed islands become colonies. Each sends one chosen good by airship at a fixed rate. Airships are limited, so routes are a choice.
- **New goods:** Timber, Planks, Lamp Oil, Lanterns.
- **New tier:** Engineers.
- **New blocker:** Wreckage (costs Planks; hides airship parts).
- **Islands:** five plus a capstone.
