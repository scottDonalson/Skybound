# Skybound — Strategy and Balance

**Date:** 2026-12-01 · Companion to `01-game-design.md`

This document specifies the decisions the game asks of the player, the rules that keep those decisions real, and how to test that they are. All numbers are **starting values for tuning**. None has been playtested.

---

## 1. The test for a decision

A choice is strategic only if the right answer depends on the situation. For every decision below, this document states:

- **The tension:** what you gain and what you give up.
- **When each option is right:** at least two situations with different answers.
- **What would kill it:** the balance mistake that makes one option always correct.

If a decision cannot pass this test in the prototype, change the rules or remove the choice.

---

## 2. The decisions

### D1. Merge or keep

**Tension:** merging trades output for space. The alternative way to get space is clearing a blocker, which costs goods and crew time.

| Level | Output | Workforce needed | Tiles |
|---|---|---|---|
| 1 | 1.0 | 2 | 1 |
| 2 | 1.7 | 4 | 1 |
| 3 | 2.9 | 8 | 1 |
| 4 | 5.0 | 16 | 1 |

Two level 1 buildings give 2.0 output for 4 workers on 2 tiles. One level 2 gives 1.7 for the same 4 workers on 1 tile. Each merge costs about 15% of output and frees a tile. Nothing else.

- **Keep** when there is room, or when a blocker is cheap enough to clear for room.
- **Merge** when the island is full and the next blocker is expensive or the crew is busy. Later (M2), also when you need the level 3 recipe or a level 4 aura.
- **Killed by:** merged output of 2.0 or more (merging is always right), or space so plentiful that it never runs out (merging is never right). Tile scarcity is the lever: if players never run out of space, shrink the opening area or raise blocker costs.

**Changed in M1 after testing with bots.** The first version also had merging save workers (2, 3, 4, 5 per level). Output per worker then rose with every level, and a bot that merged at every opportunity was fastest on both islands: merging was simply correct. With workers preserved, that bot is the slowest on both, and the bot that weighs merging against clearing is the fastest.

Two further rules give merging weight:

- **Rising prices.** Each additional building of a type bought on an island costs 15% more than the last. A level 4 building is eight purchases. Levelling one chain competes with everything else you could buy.
- **No undo.** A merge is permanent for that run.

### D2. Which blocker

**Tension:** every clear spends goods and ties up a crew; each blocker leads somewhere different.

- **The cheap one** when you need space now.
- **The one with a Node hint** when a chain is starved of raw goods.
- **The Ruin** when you can afford a slow clear and want the relic.
- **The one on the Beacon path** when the island's economy is already sufficient.
- **Killed by:** blockers that all cost the same good (then cheapest always wins), or hints that reveal nothing (then it is a guess, not a choice). Families must draw on different chains, and the frontier must usually offer at least three options from at least two families.

### D3. Which chain to grow

**Tension:** wisps and tiles spent on one chain are not spent on another.

- Grow **food and water** when citizens are short and workforce is the limit.
- Grow **the chain a blocker family needs** when the frontier is expensive in that good.
- Grow **the Beacon's goods** when the path is open.
- **Killed by:** one good being the bottleneck for the whole island at all times. Each island should shift its bottleneck at least twice.

### D4. Promote a Dwelling or not

**Tension:** promoted citizens supply the workforce advanced buildings need, consume more goods, and no longer supply the lower tier's workforce.

- **Promote** when advanced buildings are idle for lack of staff and the extra needs are already covered.
- **Hold** when basic buildings would lose staff or the new needs would not be met (workforce drops in proportion to unmet needs).
- **Killed by:** higher tiers also counting as lower-tier workforce. They must not.

### D5. Invest or cash in

**Tension:** goods delivered to the Beacon end the island sooner; goods reinvested make later deliveries faster.

- **Invest** early, while payback is short.
- **Cash in** once remaining requirements are smaller than what further investment would return in the time left.
- This is the main decision of an Expedition, where the clock is fixed.
- **Killed by:** Beacon stages that are trivially small (never a trade-off) or building payback so slow that investing never beats delivering.

### D6. Leave or stay

**Tension:** optional objectives pay extra Knowledge and relic chests; moving on unlocks new content sooner.

- **Killed by:** optional rewards so large that skipping is never right, or so small they are ignored.

### D7. Which tech

**Tension:** Knowledge is permanent and scarce. Three branches, and a tier cannot be fully bought before the next opens.

- **Killed by:** one branch being better on every island. Check with the bots (section 5) that each branch-first order wins on some islands.

### D8. Leader and relic loadout

**Tension:** leaders pair a strength with a drawback for a whole era; relics are three slots from a growing collection, chosen per run.

- **Killed by:** drawbacks that do not bite, or a relic that belongs in every loadout.

### D9. What to set up before leaving

**Tension:** storage caps and a single crew mean the island can stall while you are away.

- Start the long clear before a long absence, the short ones while playing.
- Build Warehouse capacity for the good that will overflow, or let it overflow and spend the wisps elsewhere.
- **Killed by:** offline caps so generous nothing ever fills, or so tight the player feels punished for sleeping.

---

## 3. Supporting rules

### Adjacency

- A processor next to (not diagonal from) a building that makes its input gets +10% output per such neighbour, up to +20%.
- A level 4 building gives +10% output to every adjacent building in the same chain.
- Buildings move freely, so adjacency is a layout puzzle that gets harder as the grid fills.

### Workforce

- Each tier of citizen supplies one unit of that tier's Workforce per head.
- Buildings declare which tier they need. Staffing is automatic and proportional when short; there is no per-building assignment.
- Workforce supplied is scaled by how well the tier's needs are met.

### Citizen needs (per head, per minute)

| Tier | Needs | Dwelling capacity by level |
|---|---|---|
| Settler | 1 Water, 0.5 Berries | 4 / 7 / 12 / 20 |
| Artisan | Settler needs + 0.5 Cloth | 4 / 7 / 12 / 20 |
| Engineer (Era 2) | Artisan needs + 0.25 Tools | 4 / 7 / 12 / 20 |

### Crews and clearing

- One crew per island to start. One blocker per crew at a time.
- Clear times scale with distance from the landing area: seconds at the edge, hours near the Beacon on late islands.
- The goods are paid when the clear starts. Cancelling refunds half.

### Drift Crates

- The timer counts only time with the app in the foreground and pauses while a crate is waiting.
- Reward size is tied to current production so crates stay relevant on late islands without outgrowing them.
- A session of ten minutes yields at most six crates. If bots that open every crate finish an island more than about 15% faster than bots that open none, crates are too strong.
- In Expeditions crates work the same way for everyone. Their value there needs separate tuning, because time spent with the app open becomes a competitive advantage.

### Switching buildings off

- Any extractor or processor can be switched off and on. While off it makes nothing, consumes nothing and needs no workers.
- This is the player's way out when one chain starves another, and a small lever for directing scarce workers.

### Storage

- Each good has an island cap. Warehouses raise all caps; a Warehouse's level multiplies its contribution.
- Production of a good at its cap stops, and so does consumption of its inputs.

---

## 4. Pacing targets

These are goals to tune toward.

| Thing | Target |
|---|---|
| First island | 20 to 30 minutes of continuous play |
| Islands 2 to 5 of Era 1 | Half a day to two days of check-ins each |
| Era capstone | Three to five days |
| A session | Two to ten minutes, with at least one D1 to D5 decision |
| Sessions per day for an engaged player | Four to six |
| Offline cap | 8 hours base |
| Drift Crate interval | 90 seconds of open-app time, one waiting at a time |
| Drift Crate value | About 2 to 3 minutes of the island's current production |
| Expedition | About 72 hours; a committed free player finishes roughly 70% of the milestone track |

### Growth curve

- Requirements (blocker costs, Beacon stages) grow by a constant factor per island: start with ×3.
- Player power from tech and relics should grow by about ×2 per island, so each island takes somewhat longer than the last.
- Within an island, costs grow with distance from the landing area: ×1.25 per ring of blockers, and clear times ×1.3. (The first guess of ×1.6 put the far blockers of a 7×7 island beyond its storage.)

---

## 5. How to test balance: bots

The simulation is a pure function (see `05-technical-architecture.md`), so it can be played by scripts. Build these before tuning by hand.

All bots share the same economy management and the same route-finding toward missing nodes and the Beacon. They differ in the decision under test.

| Bot | Policy | Status |
|---|---|---|
| **Sprawler** | When out of room, clears the cheapest blocker. Merges only when nothing can be cleared. | Built (M1) |
| **Stacker** | Merges at every opportunity, full or not. | Built (M1) |
| **Balanced** | When out of room, clears if a blocker is affordable right now, otherwise merges. | Built (M1) |
| **Rusher** | Clears only the Beacon path; delivers as soon as possible. | M3 |
| **Completionist** | Clears everything before delivering. | M3 |

Run every bot on every island and record time to completion: `npm run balance`.

**Pass conditions:**

- Neither pure strategy (Sprawler, Stacker) is fastest on every island.
- Sprawler and Stacker are both beaten by Balanced on most islands. Pure strategies should lose to mixed ones.
- The gap between the best and worst bot on an island is between about 1.3× and 3×. Smaller means choices do not matter; larger means one mistake is ruinous.
- For each tech branch, a bot that buys that branch first is fastest on at least one island.

Bots also produce the pacing numbers in section 4 without anyone having to play for three days.

### Results at the end of M1 (2026-12-01)

Bots play without pausing, so these are the floor for an attentive player.

| Island | Sprawler | Stacker | Balanced |
|---|---|---|---|
| Homestead | 34m 55s | 1h 19m | 34m 00s |
| Iron Ridge | 1h 43m | 2h 29m | 1h 30m |

All pass conditions that apply to M1 hold. Two things to watch:

- On Homestead, Sprawler and Balanced are within a minute of each other: blockers there are cheap enough that merging barely matters. That is acceptable for a tutorial island but means D1 only becomes a real decision on Iron Ridge.
- Homestead takes a bot 34 minutes against a target of 20 to 30. A person will be slower. Shorten it if the first session drags.

### Things the bots found

- **A soft-lock.** Condensers could consume every Wisp while settlers drank the Water as fast as it was made, leaving nothing to build with and no way out. Fixed by letting the player switch a producing building off and on (section 3).
- **Squatting on nodes.** A bot that put a Dwelling on Fertile Soil could no longer grow Berries. The build menu now warns when a building would cover a node, and buildings can be moved off.

---

## 6. Questions the prototype must answer

1. **Is paying goods to clear blockers satisfying enough, or do blockers need units?** Gold and Goblins has you assign merged workers to rocks. This design uses a crew and a goods cost to avoid a second merge system. If clearing feels like pressing a buy button, test mergeable crews.
2. **Is a 15% output loss on merge the right size?** Try 10% and 25%.
3. **Does free building movement remove too much tension?** The alternative is a small wisp cost to move.
4. **Is the frontier hint system readable on a phone screen?**
5. **Does promotion feel like a decision or a trap?** First-time players should be warned about the workforce change.
