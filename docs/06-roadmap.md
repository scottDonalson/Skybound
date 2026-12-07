# Skybound — Roadmap

**Date:** 2026-12-01 · Re-planned after the owner played the first prototype and the game's goal changed (`01-game-design.md`, version 3).

Each milestone has a goal, a scope, an exit test and a size. Sizes are relative (S, M, L, XL); no calendar estimates are given because they depend on hours per week.

A milestone is done when its exit test passes, not when its scope list is ticked.

---

## Summary

| # | Milestone | Question it answers | Size | Status |
|---|---|---|---|---|
| M0 | Foundations | Can the structure run on a phone? | M | Done |
| M1 | One island | Do the island rules work at all? | L | Done as a prototype; its findings reshaped the game |
| M2 | The world | Is raising your people across islands worth doing? | XL | Built, not yet played |
| M3 | Depth and direction | Does it stay interesting for weeks? | L | |
| M4 | Solo events | Is a timed run exciting without a leaderboard? | M | |
| M5 | Production quality | Does it look and feel like a real game? | XL | |
| M6 | Backend and Expeditions | Does competition work and stay fair? | XL | |
| M7 | Monetization | Will anyone pay, and does it stay fair? | M | |
| M8 | Soft launch | Do strangers come back? | L | |
| M9 | Launch and live operations | Can one person keep it running? | Ongoing | |

**Two gates where the project should stop and reconsider:** after M2 (is the main game worth playing) and after M8 (do the numbers work).

---

## M0. Foundations — done

Workspace with `packages/sim`, `packages/content`, `tools/balance`; tests and CI; Skia map with pan, zoom and drag-to-merge; save loading awaited; Expo SDK 58.

Exit test passed on the owner's Android phone in Expo Go on 2026-12-01: 61 fps with a full 9×9 grid, up to 121 fps on a 120 Hz display.

## M1. One island — done as a prototype

Built: tiles, blockers with a frontier and hints, a crew, buildings with levels, merging, storage, settlers and workers, a staged Keelstone, pausing, offline time, replay from an action log, two islands, three bots, and phone screens for all of it.

**What playing it found (the owner, 2026-12-01):**

- Merging lowered production. An upgrade should be an upgrade.
- Clearing a tile gave nothing back.
- There was no reason to be doing it. Finishing an island and moving on was a race with no purpose.

Those three findings are why M2 is what it is. M1's original exit test (a week of wanting to keep playing) was not met and is carried forward to M2, where it belongs.

## M2. The world — done

**Goal:** find out whether the real game is worth playing: raising Drifters into Riggers across islands you find, take and supply.

**Built:**

- [x] Upgrades that raise output, cost goods and need more workers
- [x] A find under every blocker, visible before clearing
- [x] Two tiers of citizen with promotion, and workplaces that need a particular tier
- [x] Layout bonuses, level 3 recipes, Mooring, Crow's Nest, Drift Crates
- [x] The world: every held island running at once
- [x] Skydock and ships; scouting by direction and distance; sightings
- [x] Landing with a kit; islands kept after their Keelstone is rigged; unrigged Keelstones slow ships
- [x] Routes, with a return cargo
- [x] Three islands: home, Iron Ridge (metal), Mist Meadow (cloth)
- [x] Sky names throughout
- [x] Phone screens: island tabs, World screen (people, milestones, ships, scouting, landing, routes), finds, promotion, trading, crates
- [x] Joining: an island whose Keelstone is rigged can be fitted with sails, sailed home and stitched onto the home island's grid at an edge the player picks
- [x] The map can be looked at straight down as well as from an angle
- [x] The Beacon replaced by the Keelstone; Wisps replaced by Driftwood; top-level upgrades need Ingots; later ships need Ingots, then Sailcloth, then Rigging
- [x] Buildings can be taken down, for half the base cost as far as storage has room
- [x] A bot that plays the whole world (`npm run balance:world`), comparing leaving home early, late and never
- [x] A first-time guide: one suggestion at a time, never required, can be switched off
- [x] Playtest shortcuts: fill storage, rig a Keelstone, bring a sailing island in
- [x] Pacing through all current content: the world bot lands on Iron Ridge at about 2 hours, joins it at about 18, and joins Mist Meadow at about 44. Ships take an hour to build, islands sail for 8 hours per unit of distance, and Mist Meadow's landing kit needs Ingots
- [x] Finds only pay out goods the island could make itself
- [x] The world bot plays the whole chain: ships what each island cannot make, raises Riggers, and brings both islands home
- [x] 94 unit tests; scripted runs through the whole path and through a join; bundles for Android

**Not done:**

- [ ] Joining, the join planner and the top-down view have not been seen on a phone
- [ ] The upgrade fee still looks too low. Pacing between islands is tuned; this is not.
- [ ] Milestones pay nothing (moved to M3 with the rest of rewards)

**Exit test**

- They can say why they are playing, and it is about their people.
- Expanding felt like their decision: they can describe a moment of choosing between going and staying.
- The world bot shows neither expand-early nor build-up-first is clearly faster. **Met:** they finish within about 3% of each other.

The owner dropped the week-of-play requirement on 2026-12-02 and moved on to M3. What playing turns up is fixed as it is reported.

## M3. Depth and direction

**Goal:** enough game to last weeks, and a clear sense of where it is going.

**Scope**
- [x] Windwrights and their chain (Amber to Lanterns, Skygrain to Flatbread); a Shipyard that improves every ship.
- [x] More sky: Amber Hollow to the south and Windrow Terraces to the far west.
- [x] Milestone rewards, claimed on the World screen: goods, or another crew.
- [x] What a bigger home unlocks: Windwrights only settle on a home of two islands or more.
- [x] Needs that begin once a tier has grown: twenty Windwrights expect Flatbread as well.
- [x] Farhaven, the far island: 9 by 9, found only with a Shipyard.
- [x] Rewards never pay out metal: a milestone was letting a player who never left home reach level 3.
- [x] Renown replaces the tech tree: earned from passing ships and from bringing islands home, spent on lasting perks.
- [ ] Windwrights can now arrive after the second join and have Farhaven to work toward, but the bot shows neither: it raises them only at about 88 hours and never reaches Farhaven in a week. Untested by play.
- [x] The shortage spiral is closed: when workers are short, buildings that make what people live on (and the inputs to it) are staffed first. In the bot's runs populations no longer collapse.
- [ ] The world bot is not dependable late on. It now upgrades when building gets too dear, and one strategy joins all four nearer islands at about 85 hours with Windwrights and a Shipyard soon after; the other stalls with three joined and home short of Water and Berries. Pacing past the second join is not tuned.
- [x] Building prices rise with every purchase of a type, so on a large joined home new buildings soon cost more than storage holds. The Build panel now says so and points at upgrading.
- What a bigger home unlocks: joining islands should open something beyond more room, such as tiers or buildings that need a home of a certain size (to be designed).
- Past the content ceiling: the world bot finishes everything in about two days of continuous play, with both islands joined and nothing left to do. The new tier and the new islands are what lift it; the target is weeks.
- The first-time guide, proven on a new player. A first version shipped in M2.
- The world bot taught each new tier and island as it is added, so pacing is tuned as content lands.
- [x] The People screen: every tier's numbers, needs and whether each is met on each island, where they live, what they work in, how to raise the next tier, and milestones to claim.
- [x] Passing ships: traders every three hours who take a surplus and pay more than it is worth in something home is short of. The first of the evergreen loops.
- [x] The endless sky: once the charts are exhausted, a scout at full reach always finds a new generated island, each further and harder than the last. No cap on how large home may grow (decided 2026-12-02).
- [ ] A very large home has never been drawn on a phone. The map draws every tile of a joined island every time it changes; past some size that will need tiles off screen left out.
- [ ] Prices in the endless sky, Renown costs and perk strengths are first guesses. The world bot does not play past the charted islands.
- [ ] Timed Expeditions (M4 onward). No prestige reset: decided 2026-12-02.
- [x] Partial information from scouting: a scout that sweeps past an island finds it without learning its ground. Sending one exactly that far, or landing, settles it.

**Exit test:** a new player reaches Riggers without help, and the owner is still finding decisions in week three.

## M4. Solo events — done

**Goal:** prove timed runs before building a server for them.

**Scope**
- [x] A self-contained Sprint island beside the world, played with the ordinary island rules.
- [x] Sprint: 24 hours on the device's clock, a ship that takes deliveries for score, and a track of eight rewards paid into the world as Renown and basic goods.
- [x] Three templates defined as data in `packages/content/src/sprints.ts`: Gale Season, Iron Rush, Loom Fair. They come round in order.
- [x] A Sprint bot (`npm run balance:sprint`) that plays each for the full day, used to set each track.
- [ ] Nothing here has been seen on a phone.
- [x] Tracks set from the bot's day-long score on all three (about 420,000, 1,435,000 and 432,000). The top step is roughly what the bot reaches; a person should get most of the way.
- [x] A schedule: a new Sprint opens three and a half days after the last one was started, so two a week.
- [x] Winding the phone's clock back buys no time in a Sprint. Winding it forward still opens the next one early; only a server (M6) stops that.

**Exit test:** a new template can be added by editing data only. Met. (The owner dropped the requirement to judge the last hour by play on 2026-12-02.)

## M5. Production quality

**Goal:** it looks, sounds and feels finished. The largest milestone, and the one most likely to need outside help.

**Scope**
- [x] A first art style, drawn in code: every building has its own shape on its walls (a roofed Roost, a masted Drift Net, a chimneyed Smelter, a hull at the Skydock and so on), levels show as height and pips, blockers are drawn clouds, growth, rock and storm, and the Keelstone is a cut stone. Decided 2026-12-02: this carries the game to its first test with strangers.
- [x] A way in for real art: a PNG named for a building, blocker or the Keelstone, dropped into `apps/mobile/assets/art` and registered with `npm run art`, replaces the drawn shape in the angled view. Templates and the full list are in `docs/09-art-guide.md`. The owner is making the art with Adobe Creative Cloud (decided 2026-12-02).
- [ ] Commissioned art: the icon, store screenshots and key art from an illustrator, and possibly the full building set. Only after a test with strangers shows people come back.
- [x] A pulse where something is built, upgraded or cleared.
- [x] Inside a workplace (2026-12-05): a work board with its three jobs (bringing in, working, sending out, named per building), how each is going, workers present of needed and what share of its possible output it is making; and a room, seen from above, where figures carry and work at the pace of each job. Drawn in plain shapes and emoji until there is art.
- [x] Four rules inside workplaces: the crew is shared between the three jobs by the player, stations are practised with work, something breaks now and then while the game is open, and finds turn up. `01-game-design.md` section 7. Bots leave crews even and take no finds; with that, the long-play check has first landing about 2h, first join about 17h 30m and second about 33h 30m, and the Sprint bots score 84% and 90% of the top step.
- [x] Coin (2026-12-05): tax from people, gentle upkeep that never puts the purse in debt, one purse for all islands, selling and buying at a Mooring, and paying a crew to finish now. `01-game-design.md` section 7. The bots neither earn for a purpose nor spend, so the pacing figures above are unchanged.
- [x] Coin in every building price, upgrade, promotion and ship (2026-12-05), at two and a half times the worth of the materials. Tried at 1, 2.5 and 4 times with the bots, which now spend from the world's purse: 2.5 is the highest at which both ways of leaving home still reach a second join in 40 hours (first landing about 2h 35m, first join about 18h, second about 34h). The bots never sell goods for coin, so a player who does will be ahead of them.
- [x] Every island has its own outline and amount of land (2026-12-05). `npx tsx tools/balance/src/shapes.ts` prints them. With less land the bots are slower in places: first landing 2h 15m to 3h 10m, first join 18h to 22h, second join 34h to 38h; every check still passes, with the two ways of leaving home now 1.4 times apart to Ingots (the limit is 1.5).
- [x] Three places to begin, chosen when a game is started: Homestead, Iron Shelf and Windward Reach. `01-game-design.md` section 7. `npm run balance:world -- 40 shelf` (or `reach`) plays the bots from one of them.
  - Iron Shelf: every check passes (first landing 2h 20m to 2h 50m, first join 18h to 20h, second 34h to 36h; a level 3 building inside half an hour, which is its point).
  - Windward Reach, after seasons (2026-12-05): it now begins in the south, in the gales. From the north the bot that sails early never brought an island home; from the south or west it does (first landing 1h, first join about 23h, second about 39h, which is close to the 40h the check allows). Its Keelstone had been drawn boxed in by Stormwall, which cannot be cleared from home; that is put right. The bot that builds up first still never leaves: the trace (`npx tsx tools/balance/src/startTrace.ts reach`) shows it with stores full and the Keelstone six rings away through plain cloud, not clearing toward it. That looks like the bot, which only clears when it wants room, and not the island; a person can reach the Keelstone. Unproven until someone plays it. The owner chose (2026-12-05) to leave it in the chooser without a warning.
- [x] Seasons (2026-12-05): four regions each in a different season, turning every eight hours; a quarter more or less of what is made, by good; home sailed between regions for coin, with sails that can be bettered; the sky and ground washed in the season's colour; a line on the top bar and a section on the World screen. `01-game-design.md` section 7.
- [x] Finding islands is required (2026-12-05): each rank of people waits for enough of the sky to be found, and seven challenges about scouting, holding and joining follow the opening ones. `01-game-design.md` section 7.
- [x] Coin retuned to matter (2026-12-05): lower tax that rises steeply by rank, upkeep that rises with the square of a building's level, and coin prices that rise steeply with a building's worth. With the bots: first landing just under 3h on Homestead and Iron Shelf and 1h on Windward Reach; first join 19h to 23h; second join 35h to 39h; every check passes on Homestead and Iron Shelf.
- [x] The purse has a limit set by people's rank (2026-12-05), which is what finally made coin scarce: a bot that held 86,000 coin at 35 hours now holds between 500 and 7,000 against a limit that grows from 1,000 to about 7,000. Tried first and set aside: tighter tax and upkeep (stalled the bots), upkeep by the cube of a building's level (too hard on Iron Shelf), bots that sell surplus with no limit on the purse (coin rose past 200,000), and a purse starting at 300 (the smaller homes could not hold the price of a second ship).
- [x] The balance bots play more like a person (2026-12-05): they build a Mooring once they have Riggers and sell stores that are nearly full, but never what they are saving; and a free crew is always sent toward a Keelstone that cannot be reached yet. The second of these settled Windward Reach: its stay-home bot had never left because the island begins with room to spare and the bot only cleared when it wanted room. It now lands at 8h and joins at about 24h, so the island was winnable all along.
- [x] With all of that, over 40 hours: Homestead passes every check (first landing just under 3h, first join about 21h, second about 37h). Iron Shelf and Windward Reach pass all but one each: on both, the bot that builds up first brings one island home (18h 30m and 24h 20m) but not a second inside 40 hours. Windward Reach's two bots are also far apart to Ingots (3h against 9h), which is that start's nature: it rewards sailing early.
- [ ] Coin still to set against real play: whether the limit is felt at all early on (a ship is 510 coin and the purse starts at 1,000), and what a purchase of coin for money should do at the limit.
- [x] Drift Nets and Skydocks stand only at the edge of the island (2026-12-05), and the Drift Net's three jobs are now Cast the nets, Haul in and sort, Stack the wood. Dragging one inland is refused with a message, but the drop highlight does not yet show red there.
- [x] Sprints play on goods alone (2026-12-05): no coin and no edge rule there. The coin retune had quietly broken them (Loom Fair's bot fell to 4% of its top step) because Sprints were not re-checked after it; with coin taken out they score 103%, 85% and 130%. Sprint islands are small squares with one tile of open coast, which is why the edge rule is left out too. Loom Fair's target now looks too easy.
- [x] An art log, `docs/10-art-log.md`: what each picture was made with, the model and the exact words.
- [x] With the edge rule and bots that keep the coast for what needs it, every milestone check passes on all three starts (first landing under 3h, or under 1h on Windward Reach; first join 18h to 24h; second 34h to 40h).
- [ ] Seasons not yet: an effect on ships or on clearing; seasonal art; anything falling from the sky (rain, leaves, snow).
- [ ] Not seen on a phone yet: island outlines, coin on the top bar, the room, the work board's controls, the marks over buildings, and turning the island.
- [x] Rooms and the worker can take pictures (`room-smelter.png`, `worker.png`), a room is three wide by two tall on every phone, and a building can have a picture for each side the island is seen from (`-v1` to `-v3`), which is the way in for models rendered from 3D. `09-art-guide.md`, rewritten 2026-12-05.
- [ ] The art itself: twelve rooms, a worker, and the buildings.
- [x] Workers on the island (2026-12-05): the carriers on the roads are figures rather than dots, a crew of two works at whatever is being cleared, and someone stood outside every workplace. Drawn by the game; they change no rules. The figures outside workplaces were taken out on 2026-12-06: once buildings had real pictures they stood in front of them and got in the way.
- [ ] 3D models and free rotation (owner's wish, 2026-12-05), to start with the artwork. Needs a 3D renderer in place of the flat map.
- [x] The island turns a quarter at a time (two buttons on the map), in place of the button that switched to the top-down view. Looking straight down is still a setting. The game's rules never know which way the player is looking: the map turns what it is given and turns taps and drops back.
- [x] Buildings in three sizes (1, 2×1, 2×2), shown in the build menu, with home grown to 9×9. Saves from before are carried over: old home ground is set into the new, and anything that no longer fits is moved or paid back. Bot pacing after the change (2026-12-02): first landing about 1h 45m, first join about 19h, second about 35h.
- [x] A long building can be turned a quarter (the Turn button on its panel), and the build menu puts one down turned when that is the only way it fits.
- [x] The Windbreak (first built as the Well): Roosts within two tiles of one house a quarter more, and it reaches a tile further with each level. Its reach is shaded on the map while it is selected. The bots do not build Windbreaks, so bot pacing is without them.
- [x] The Windbreak shelters only what is downwind of it (2026-12-07): every island has a wind from one side, shown by white arrows off that coast; the lee is three tiles wide and three deep, and a tile deeper with each level.
- [x] The island turns in eighths (2026-12-07): four views from the corners and four from the sides between, where the ground is drawn square on. Every building is rendered from all eight. A step toward free rotation, not a replacement for it.
- [x] Haul distance: a workplace more than two tiles from whatever makes its input (or from a Hold or Skydock) loses a tenth of its output per extra tile, half at most. The bots place workplaces to keep hauls short; with it their pacing on 2026-12-02 was first landing 2h to 2h 40m, first join 19h to 20h, and one of the two strategies no longer reaches a second join inside 40 hours.
- [x] Roads the game lays for itself: a worn path from each workplace to what it fetches from, red where the distance costs output, with carriers moving along it while the workplace is working. Cosmetic: it shows haul distance, it decides nothing.
- [x] Opening challenges: fifteen small things to do, one at a time and in order (build a Roost, have 8 Drifters, upgrade something, build a Skydock, land on a second island and so on), each paying a little when claimed. Shown in a strip above the map. The bots do not claim them.
- [x] The guide teaches the placement rules with tips shown once each and put away with "Got it": what a red road means, that buildings have sizes, and what a Windbreak is for.
- [x] Whatever is selected is outlined over the buildings, with a marker above a selected building.
- [ ] Toppers on big buildings are the small ones scaled up (the Loom's roof excepted).
- [x] The sky, with the Heart hanging in it, and islands drawn as slabs of rock with an underside.
- [x] Sound effects for tapping, picking up, dropping, building, upgrading, clearing, crates, refusals and big moments, with a setting to turn them off. The sounds are made from plain tones by `tools/sounds/make.py`; a recording of the same name replaces any of them.
- [ ] Music, and animation beyond the pulse and the carriers on the roads.
- [x] Vibration on picking up, moving, upgrading and being refused.
- [x] Settings: guide, vibration, and which way the map is looked at, remembered between sessions.
- [x] Performance for a very large home: only what is on or near the screen is drawn once a home passes 140 tiles of land.
- [x] A crash screen with a way back in. The save is not touched by a crash.
- [x] Faults are recorded on the phone (the last eight), and a tester can share a report from the menu or the crash screen through their own share sheet. Nothing is sent by the game.
- [ ] Crash reporting and analytics that leave the phone by themselves. These need a service chosen and a privacy decision: the owner's to make.
- [x] Nothing on the map is told by colour alone: a stalled building's mark has a shape for each reason, level pips point up or down for a bonus or a haul loss, a long-haul road is a broken line, the drop target shows a cross or a plus, and a cost you cannot meet is marked. Icon-only buttons have spoken names.
- [ ] Accessibility still open: the map itself cannot be read by a screen reader, blocker hint dots are colour only, and large system text sizes are untested.
- [ ] A polished return summary and World screen.

**Exit test:** five people who have never seen the game reach their second island without help, and a screen recording could pass as a store preview.

## M6. Backend and Expeditions

**Goal:** competition.

**Scope**
- Accounts, cloud save, server time.
- Event service: schedule, definitions, brackets, submission, verification by replay, leaderboards, rewards.
- Expedition screens.
- Abuse handling.

World actions are not yet logged the way island actions are. Events are single islands, so replay verification already works for them; the world needs its own log before cloud save can be trusted.

**Exit test:** a closed test with at least one full bracket of real players completes an Expedition; a tampered client is rejected; the same account works on two devices.

## M7. Monetization

**Goal:** the model chosen in `04-events-and-monetization.md` works end to end.

**Exit test:** a real purchase and refund complete correctly on both platforms in the test environment; the compliance checklist is fully ticked; store review passes.

## M8. Soft launch

**Goal:** find out whether strangers stay.

**Exit test:** the retention and event targets in `07-launch-and-live-ops.md` are met, or there is a clear, tested path to them.

## M9. Launch and live operations

Worldwide release; more tiers and sky; an event cadence one person can sustain.

---

## Order of risk

1. Is the main game worth playing? (M2, on a phone, before any art or server)
2. Does it last? (M3)
3. Are timed runs exciting? (M4, before a backend exists)
4. Only then the expensive work: art (M5), server (M6), store (M7).
