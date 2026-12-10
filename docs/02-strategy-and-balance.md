# Skybound — Strategy and Balance

**Date:** 2026-12-01 · Companion to `01-game-design.md` (version 3)

This document specifies the decisions the game asks of the player, the rules behind them, and how to test that the decisions are real. Every number lives in `packages/content/src/` and is a **starting value**. Section 6 says plainly what has and has not been tested.

---

## 1. The test for a decision

A choice is strategic only if the right answer depends on the situation. For every decision below this document states:

- **The tension:** what you gain and what you give up.
- **When each option is right:** at least two situations with different answers.
- **What would kill it:** the balance mistake that makes one option always correct.

If a decision cannot pass this test in play, change the rules or remove the choice.

---

## 2. The decisions

### D1. Upgrade, build, or clear

**Tension:** three ways to get more out of an island, each paid in a different mix of goods, people, space and crew time.

| | Costs | Gives |
|---|---|---|
| **Build** another | Goods (rising with each one bought), 2 workers, a free tile | +1.0 output |
| **Upgrade** two into one | A fee in goods, 1 more worker than the pair | +0.3 output and a tile back |
| **Clear** a blocker | Goods, crew time | A tile, the ground under it, and a find |

Level table:

| Level | Output | Workers | Upgrade fee (× the building's base cost) |
|---|---|---|---|
| 1 | 1.0 | 2 | — |
| 2 | 2.3 | 5 | 1.5 |
| 3 | 5.3 | 12 | 4 |
| 4 | 12.2 | 28 | 10 |

Two level 1 buildings make 2.0 with 4 workers. One level 2 makes 2.3 with 5. An upgrade is always better than the pair it replaces; what it costs is the fee and the extra worker.

- **Build** while there are free tiles and workers to spare.
- **Upgrade** when tiles are short, when the ground a building needs is short (there are only so many Ore Veins), or when blockers further out have become expensive.
- **Clear** when the frontier is cheap, when the find is worth having, or when what you need is under it.
- **Killed by:** an upgrade fee so low that upgrading on sight is best (the bots still show signs of this: section 6), or workers so plentiful that the extra one never matters.

**How this rule got here.** First, merging was free and the merged building needed fewer workers; a bot that merged at every chance won everywhere. Then merging cost 15% of output, which fixed the numbers. The owner played it and said the obvious: an upgrade that makes less is not an upgrade. The cost moved from the result to the price.

### D2. Which blocker

**Tension:** every clear spends goods and ties up the crew; each blocker costs something different, hides different ground and holds a different find.

- **The cheap one** for space now.
- **The one over a node** when a chain is starved.
- **The one with the best find** when its goods are what you are short of.
- **The one on the way to the Keelstone** when the island is ready to be held.
- **Killed by:** blockers that all cost the same good, hints that reveal nothing, or finds too small to weigh.

A find is worth about 40% of the blocker's cost, paid in a good the blocker does not cost, so clearing also converts what you have into what you lack. About one find in seven is three times the size.

### D3. Expand or build up

**Tension:** a ship, the supplies to scout and a landing kit all come out of the home island, which goes without while it pays for them.

- **Expand early:** a thin home, but Ore or Mistcotton sooner, and with them the next tier.
- **Build up first:** a comfortable home, more to spend when you do go, but your people wait longer for what home cannot make.
- **Killed by:** a ship so cheap it is bought without noticing, or so dear that nobody could go early. The first ship, scouting and a Skydock cost only goods home can make; content validation enforces that.

### D4. Where to look

**Tension:** a scout searches one direction to a chosen distance. Further costs more supplies and more time, and may still find nothing.

- **Near** is cheap and quick and finds what is close.
- **Far** in one go costs more but finds what a near search would miss.
- **Killed by:** every direction holding something at every distance (then it is not a search), or nothing to distinguish directions at all. Later: partial information ("smoke to the north") so the choice is informed.

### D5. Which island to take, and when to rig its Keelstone

**Tension:** a sighting shows what the island's ground is good for and what the landing kit costs. Landing gets a foothold; rigging the Keelstone halves every trip there, and costs goods the island could have used.

- **Killed by:** only one island ever in sight, or a Keelstone so cheap or so dear that the choice makes itself.

### D6. What each ship carries

**Tension:** ships are few. Each carries one good one way, and optionally another back.

- Food out to the mining island, metal home. Or cloth to where the Riggers live. Or a ship held back to scout.
- **Killed by:** enough ships for every job.

### D7. Promote a Roost or not

**Tension:** promoted citizens staff the advanced workplaces and need more; they stop counting as workers of the tier they left.

- **Promote** when advanced workplaces stand idle and the new need is already supplied.
- **Hold** when the workplaces they staffed would empty, or the new need cannot be met.
- **Killed by:** higher tiers also counting as lower-tier workers. They do not.

### D8. What to set up before leaving

**Tension:** storage caps, a single crew per island and ships that wait when there is nothing to load mean things can stall while you are away.

- **Killed by:** caps so generous nothing fills, or so tight that sleeping is punished.

---

## 3. Supporting rules

### Workers

- Each citizen supplies one worker of their own tier. A landing party supplies a few Drifter workers who need no housing or supplies.
- Buildings declare which tier staffs them. Staffing is automatic; when short, every workplace of that tier slows in proportion.

### Citizen needs (per head, per minute)

| Tier | Needs | Roost capacity by level |
|---|---|---|
| Drifters | 2 Water, 1 Berries | 4 / 9 / 20 / 44 |
| Riggers | Drifter needs + 1 Sailcloth | 4 / 9 / 20 / 44 |

- A tier's population moves toward (housing) × (share of needs met).
- Promotion costs goods, scaled by how many the Roost houses, and needs the lower tier fully supplied.

### Layout

- A building beside one that makes any of its inputs: +10% output each, up to +20%.
- A level 4 building: +10% to every producing neighbour.
- From level 3 a building's advanced recipe applies (uses less, or makes more).
- Buildings move freely.

### Clearing

- One crew per island. One blocker at a time.
- Cost grows ×1.25 and time ×1.3 per ring out from the landing area, and by an island-wide multiplier.
- Goods are paid when the clear starts. Cancelling refunds half.
- The find is collected when the clear finishes, and is never lost to a full store.

### Storage, and switching off

- Each good has a cap per island. Holds raise every cap.
- Production of a good at its cap stops, and stops consuming its inputs.
- Any extractor or processor can be switched off: it then makes nothing, uses nothing and needs no workers.

### Ships

| Rule | Value |
|---|---|
| First ship | 250 Driftwood, 60 Water, 40 Berries; each further ship ×1.6 |
| Load | 40 |
| Travel | 45 seconds per unit of distance, one way |
| Unrigged Keelstone at either end | Trip takes twice as long |
| Scout supplies | 30 Water, 20 Berries per unit of range; out and back |
| Nothing to load | The ship waits and tries again every 30 seconds |

- A returning ship unloads only what fits at the far end and carries the rest back. What comes home is never thrown away.
- Recalling a ship puts its cargo back where it was loaded.

### Drift Crates

- About every 90 seconds of open-app time, on the island on screen. One at a time.
- Opened, worth about 20 seconds of that island's production of whatever it is shortest of. Given to a crew, a fifth off the whole clear (never less than 20 seconds, and never the last second). The player chooses which.
- Nothing else hurries a clear. Coin used to (a coin for five seconds), which made every clear instant for anyone with a full purse; that was removed on 2026-12-10.
- The first values (2.5 minutes of production) made crates worth more than playing. They were cut by about eight times.

---

## 4. Pacing targets

Goals to tune toward. None is measured yet for the multi-island game.

| Thing | Target |
|---|---|
| First ship, for a player who goes for it | Within the first session or two |
| First Riggers | Within the first few days of check-ins |
| A session | Two to ten minutes, with at least one real decision |
| Offline cap | 8 hours |
| Expedition | About 72 hours |

---

## 5. How balance is tested

The simulation is a pure function (`05-technical-architecture.md`), so scripts can play it.

**What exists:** three bots that play **one island on its own** and are timed to its Keelstone. They differ in when they upgrade: never unless forced (Sprawler), whenever affordable (Stacker), or weighed against clearing (Balanced). `npm run balance`.

**What that measured, and no longer does.** In the first prototype an island's Keelstone was the whole game, so time-to-Keelstone was the right measure. It is now one step. The bots know nothing of ships, scouting or other islands, and only home can be played alone, so the report covers home only.

**What is needed:** a bot that plays the world, measured on time to reach a tier (for example, 12 Riggers fully supplied), in at least two flavours: expand early and build up first. The pass condition for D3 is that neither is clearly faster.

---

## 6. What has and has not been tested

**Tested by unit tests (85):** every rule in sections 2 and 3 does what it says, including ships, scouting, landing, routes and offline time.

**Tested end to end without a phone:** one scripted run through the real content: Skydock, ship, a scout that finds nothing, a scout that finds Iron Ridge, a landing, building there, a supply route, eight hours away.

**Tested by bots, with reservations:**

- Home alone takes a bot about 19 to 21 minutes to rig its Keelstone.
- On the earlier five-island set, the bot that upgraded whenever it could afford to was fastest on three of five islands. That suggests the upgrade fee is too low. It was not retuned, because the measure changed underneath it.
- The bots were unreliable on the larger islands: small changes to their logic moved results by hours. Their numbers should not be leaned on until they are rebuilt for the world.

**Not tested at all:**

- Whether expand-early and build-up-first are both viable (D3).
- Any pacing in section 4.
- Whether Iron Ridge and Mist Meadow can be worked from a landing kit by a real player.
- Anything on a phone since the upgrade and world changes.

**Found by play, 2026-12-01 (the owner, first prototype):**

- Merging reduced output, which felt backwards. Changed (D1).
- Clearing a tile gave nothing. Finds added (D2).
- No reason to be doing any of it. The goal became raising your people across islands you keep (`01-game-design.md`, section 2).
