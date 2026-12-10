# Skybound — Game Design

**Version:** 3.0 · **Date:** 2026-12-01 · **Status:** Direction agreed with the owner after playing the first prototype. Not yet validated by play.

This replaces version 2.0 of this document, in which each island was a level to finish and leave. That structure is gone. `skybound-game-design-doc.md` (the original concept) is kept for history.

---

## 1. The game in one paragraph

Skybound is an idle strategy game for phones about a people who live in the sky. You start with one island and a handful of Drifters. You build the chains that supply what they need, and as their needs are met they rise: Drifters become Riggers, Riggers become Windwrights, and each rise asks for something harder to make. No island has everything. You send ships into the cloud to find others, fight to get a foothold on them, and run airships between them. Nothing is a race, except the Expeditions: timed events where everyone starts from nothing on the same passing island and is ranked.

## 2. Why you are playing

The first prototype had a goal per island (light its Beacon, which the Keelstone has since replaced) and nothing above it. Playing it, the owner asked: why am I doing this? The answer the game is now built on:

**You are raising your people.** The measure of how you are doing is which tiers of citizen you have, how many, and whether they have everything they need. There is no finish line and no winning the game. A tier fully supplied is an achievement; the next tier is the next challenge.

**Winning exists in one place: Expeditions.** There, and only there, you are on a clock and against other people.

## 3. Who it is for

The first player is the owner: someone who plays Gold and Goblins daily and spends in its competitive events, and whose other favourite games are Anno 1800 and Civilization.

| Source | What Skybound takes | Where it shows up |
|---|---|---|
| Anno 1800 | The goal itself: tiers of citizens with growing needs, met by chains that span islands | The whole main game |
| Gold and Goblins | What your hands do each session: merge to upgrade, choose a blocker, collect. Timed competitive events. | Each island; Expeditions |
| Civilization | Exploring fog, a long arc of discovery, a tech tree | Scouting, later eras |

## 4. Pillars

1. **Every session contains a real decision.** Upgrade or expand. This blocker or that one. Feed the people you have or reach for the next tier. If an option is always right, it is a chore and gets redesigned. `02-strategy-and-balance.md` is the specification for this pillar.
2. **Nothing is forbidden; things are expensive.** The game does not lock an island, a ship or a tier behind a gate. It prices them. When to pay is the player's decision and should feel like it.
3. **An upgrade is an upgrade.** Merging two buildings makes something better than the pair. Its cost is in goods and in people, never in getting less.
4. **Chains have a purpose.** Goods are made because citizens need them, blockers cost them, ships carry them or a Keelstone demands them.
5. **Time away is progress.** Everything keeps working while the app is closed, and nothing is lost by sleeping.
6. **It belongs to the sky.** Names, needs and problems come from living on rope, sail and wind around the Heart, not from a generic city-builder.

## 5. Glossary

| Term | Meaning |
|---|---|
| **Island** | A piece of land you hold. A grid of tiles with its own buildings, goods and citizens. You keep every island you land on. |
| **The sky** | Everything around your islands. Unknown until scouted. |
| **Tile** | A grid square: open, blocked, or a node. |
| **Node** | Ground that certain buildings need: Ore Vein, Fertile Soil, Mist Meadow. What an island is good for is mostly which nodes it has. |
| **Blocker** | An obstacle covering a tile. Costs goods and crew time to clear, and hides a find. |
| **Find** | Goods under a blocker, visible before you clear it. |
| **Crew** | The team that clears blockers on an island. One blocker at a time. |
| **Building** | Placed on an open tile. Levels 1 to 4. |
| **Upgrade** | Merging two identical buildings into one of the next level. Makes more than the pair; costs goods and needs more workers. |
| **Goods** | Anything made and stored. Each island has its own stock. |
| **Driftwood** | The base building material. Timber and wreckage carried round on the wind, caught with Drift Nets. |
| **Citizens** | The people. They live in Roosts, consume goods and supply workers. |
| **Tier** | A rank of citizen: Drifters, Riggers, Windwrights. Each needs more than the last. |
| **Promote** | Raise a Roost and its residents to the next tier. |
| **Roost** | A dwelling. |
| **Hold** | A warehouse: raises storage on its island. |
| **Coin** | Money. People pay it in tax; buildings cost upkeep out of that tax. One purse for all your islands, which holds more as your people rise in rank. |
| **Skydock** | Where ships are built and berthed. |
| **Ship** | Scouts the sky, carries a landing party, or runs a route. |
| **Sighting** | An island a scout has found but you have not landed on. |
| **Landing** | Sending a ship with a kit of goods to take a foothold on a sighted island. |
| **Route** | A ship carrying a chosen good back and forth between two of your islands. |
| **Keelstone** | The heavy heart of each island, buried under its blockers. Rigging it makes the island properly yours: it holds steady, ships find it at full speed, and it can be steered home. |
| **Drift Crate** | A box under a balloon that drifts in over the island about every 90 seconds, only while the app is open, one at a time. Tap it for goods, or carry it to a crew to speed their clearing. |
| **Expedition** | A timed competitive event on a temporary island. |
| **The Heart** | The small, heavy thing every island circles. See section 12. |
| **The Girdle** | The ring of air around the Heart that the islands sit in. |
| **Aether** | Premium currency (see `04-events-and-monetization.md`). |

## 6. Your people

### Tiers

| Tier | Who they are | They need | They staff |
|---|---|---|---|
| **Drifters** | New arrivals, getting by | Water, Berries | Collectors, Condensers, gardens, mines, Smelters |
| **Riggers** | The rope, net and sail makers a sky town runs on | Drifter needs + Sailcloth (it is cold in the open sky) | Looms, Riggeries, Moorings, Crow's Nests, Skydocks |
| **Windwrights** | They build and fly the ships | Rigger needs + Lanterns (for the long dark when an island swings behind the Heart). Once twenty live on an island, Flatbread as well | Shipyards, later chains |
| **Lampkeepers** (later) | They tend the Keelstones and chart the paths | To be designed | To be designed |

All three are in the game. Windwrights only settle on a home of 90 tiles of land or more, which is two islands: bringing islands home is what makes room for them. A **Shipyard**, which they staff, makes every ship carry more and travel faster, and lets scouts look one step further. That is the only way to find **Farhaven**, the largest island in the sky and the long project Windwrights are for.

A need can begin only once a tier has grown: a few Windwrights make do on Berries, twenty expect Flatbread. Until it is supplied the tier hovers at that size.

### How people work

- Citizens live in Roosts. A Roost houses one tier.
- Citizens arrive while their tier's needs are being met, up to the housing available.
- Each citizen consumes their tier's needs and supplies one worker of that tier. A tier never stands in for another.
- **Promotion:** a Roost whose residents have everything they need can be promoted. It costs goods. The residents rise with it: they now need more, staff the advanced workplaces, and no longer count as workers of the tier they left.
- If needs go unmet, fewer citizens stay and there are fewer workers. Citizens only leave while the app is open.

### When there are too few workers

Buildings that make what people live on, and the inputs to those, are staffed first. Everything else shares whoever is left. Without this a shortage feeds itself: short of water, people leave; with fewer people, less water is made.

### What you are told

A **People** view shows every tier: how many, on which islands, what they need and whether they are getting it. This is the game's scoreboard. Milestones mark the way ("20 Riggers fully supplied") and pay out when reached.

## 7. An island

Each island runs by the same rules. They are specified in `02-strategy-and-balance.md`.

- **Tiles and blockers.** An island starts mostly blocked. Only blockers touching open ground can be cleared. Each shows its cost, its clear time, what kind of ground is underneath, and its find. Blocker families cost different goods.
- **Buildings.** Extractors make raw goods and may need a node. Processors turn goods into other goods. Roosts house citizens. Holds store. Every workplace needs workers of a particular tier.
- **Outlines.** No two islands are the same shape or size (the owner's idea, 2026-12-05). Each is stored as a square, and part of that square is open sky: between a tenth and a third of it is bitten out of the coast, the same way every time for the same island. Home keeps 73 of its 81 tiles, Iron Ridge 39 of 49, Amber Hollow 37 of 49. The landing ground, the Keelstone and anything in the ground are never taken, the land stays in one piece, and there is always room for the two-by-two buildings. Islands of the endless sky each get an outline of their own. A game already under way keeps the islands it has; new landings and new games get the new outlines. Sprint islands are left square so their scores stay comparable.
- **Places to begin.** A new game asks where to begin (the owner's idea, 2026-12-05). There are three homes, each good at one thing and poor at another; the sky around them is the same. *Homestead*: a broad meadow, the most land and the most soil, so many people and good tax, but no ore, so metal waits for a ship. *Iron Shelf*: ore at home, so metal and the best upgrades come early, but it is small with less soil: fewer people, less tax, never enough hands. *Windward Reach*: begins with a Skydock and a ship, so the sky is open at once, but a good part of it is open air and the land is thin; it does badly for anyone who stays home rather than sailing, which the game leaves the player to find out. A game from before there was a choice is on Homestead and is not asked.
- **Finding the sky.** Decided 2026-12-05: finding islands is what moves the game forward, and the game says so. Riggers will not settle anywhere until two islands have been found, counting home; Windwrights until four have. An island is found when a scout sights it, and stays found when it is landed on or joined. A Roost that cannot be promoted for this reason says how many have been found and how to find more. After the opening challenges come seven about the sky: find islands, hold three, bring one home, raise Windwrights, find more, bring a second home. They pay mostly coin.
- **Seasons.** Decided 2026-12-05, from the owner's idea that an island that can move could move for the seasons. The sky has four regions, north, east, south and west, and each is in a different season. Every eight hours they all move on by one, so the sky is different at each visit and no part keeps its season; a year is a day and a third, so the same hour does not keep the same season. Seasons run from the first minute of a game. An island has the season of the region it is in.
  - *What a season does.* It adds a quarter to what is made of some goods and takes a quarter from others. **The Rains** (spring): more Water, Mistcotton and Amber, less Ore. **High Sun** (summer): more Berries and Skygrain, less Water. **The Gales** (autumn): more Driftwood and Ore, fewer Berries. **The Stillness** (winter): more of everything made in a workshop (Ingots, Sailcloth, Rigging, Lanterns, Flatbread), less Driftwood, Mistcotton and Skygrain. Over a year every raw good has its turn both ways.
  - *Sailing home.* Home begins in the north, in spring, when water is easy. It can be sailed to another region for 150 coin and 200 Driftwood; the voyage takes an hour, and until it arrives home keeps the season of where it was. Outposts stay where the sky put them, so each has seasons of its own, out of step with home.
  - *Sails.* Home's sails can be bettered three times (for coin, Sailcloth and Rigging); each cuts the voyage by three tenths.
  - *How it looks.* The sky and the ground change with the season: green after rain, gold in the gales, white in the stillness. A building can have a picture for each season.
  - *Why.* It gives a reason to look in (what is the sky doing now?), a reason to move (go where your shortage is in season), and something for coin to buy. Unlike the rest of the game it does change things while the player is away, by the owner's choice; nothing is ever lost to it, only made faster or slower.
- **Sizes.** Buildings take different amounts of ground, so where things go is a puzzle of its own. Most stand on one tile. Stores and workshops (Hold, Loom, Riggery, Lampworks, Bakehouse) are two tiles long. Heavy industry and anything a ship ties up to (Smelter, Skydock, Shipyard) is two by two. Whatever needs its own kind of ground is always one tile. A long building can be turned a quarter.
- **Working over the side.** A Drift Net and a Skydock can only stand at the edge of the island: on a tile with open sky on at least one side, whether that is the rim of the island or a bay in its outline (the owner's idea, 2026-12-05). A net catches what the wind carries past; a ship needs somewhere to lie. This is what the outlines are for: every bay and corner is coast, and coast is where Driftwood comes from. Ones already standing inland in a game from before the rule are left where they are, but cannot be moved to other inland ground.
- **Haul distance.** What a workplace uses is carried to it from the nearest building that makes it, or from the nearest Hold or Skydock. Within two tiles that costs nothing; each tile further takes a tenth off its output, down to half. So a Hold is also a depot, and a workshop wants to stand by its supplier. Decided 2026-12-02 at the owner's suggestion, after Anno. Roads laid tile by tile were considered and left out: on islands this small every road tile is a building lost. The game draws the roads itself, from each workplace to its supplier, to show the carrying going on (the owner's idea).
- **Inside a workplace.** Every building that makes something has three jobs in a row: bringing materials in, working them, and sending the goods out (a Smelter feeds the furnace, smelts the ore, carts out the metal). Each job has a pace and the slowest sets what the building makes. Four things act on that, all decided 2026-12-05 at the owner's wish for something to watch and do inside buildings, after Gold and Goblins:
  - *The crew is yours to place.* Twelve parts of the crew are shared between the three jobs, four each to begin with. Haul distance now slows bringing in rather than the whole building, so a workplace far from its supplier does better with more of its crew carrying: at the worst distance, six parts on carrying makes three quarters of full output where an even crew makes half.
  - *Stations are practised.* Each station gains a level after half an hour, three hours and twelve hours of work, and each level adds 6% to its pace. A station with more of the crew learns faster. An old building left alone ends up making 18% more.
  - *Things break.* About every forty minutes of work with the game open, something breaks at one station and halves its pace. The building's own people mend it in three minutes; a tap mends it at once. Nothing breaks while the player is away, in keeping with the rule that time away never costs anything.
  - *Finds.* Every twenty minutes of work a workplace turns something up, worth four minutes of what it makes, which waits there until taken.
  - *The room.* Each workplace can be looked inside: a room seen from above, with the three stations and the crew moving between them at the pace each job is really going. A work board lists the same in numbers. On the island a small mark hangs over a building with something broken or found. The room does not turn with the island, so it can be one flat picture.
- **Coin.** Decided 2026-12-05 at the owner's suggestion, after Anno 1800, and retuned the same day so that it is what moves the game on. People pay tax: a Drifter 0.3 coin a minute, a Rigger 1.5, a Windwright 6, in full when they have everything they need and less in proportion when they do not. Each rank pays several times the one below, so ranking people up is how income grows. The landing party pays nothing.
  - *Upkeep is gentle, and steep.* Every building but a Roost costs a fifth of a coin a minute for each tile it stands on, times the square of its level: a level 4 building costs sixteen times a new one. (The cube was tried and was too hard on Iron Shelf, which has a level 3 building in half an hour.) One switched off costs nothing. Upkeep comes out of the tax before it is paid in and can eat all of it, but never more: there is no debt, and the purse never goes down for standing still or for being away. So an island of upgraded buildings cannot be paid for by Drifters; it needs Riggers and Windwrights.
  - *One purse, with a limit.* Whatever any island's people pay goes into one purse, kept at home and spent from anywhere. Coin is not cargo. Each island you hold adds 1,000 coin to what the purse holds, and every roof adds more: 3 for a Drifter, 30 for a Rigger, 150 for a Windwright. Tax and selling stop when it is full; a reward or a find can take it over. This is the rule that makes coin matter (2026-12-05): without it coin piled up in every long wait whatever was done to tax and upkeep, as it does for no other good, since every other good has a store that fills. It also means the dearest things need people of rank or more islands: a level 4 Lampworks costs about 2,200 coin to upgrade to and one island of 250 Drifters holds 1,750. The starting 1,000 is what a small home needs to hold the price of its second ship (816); with 300 the two smaller starts could never save for one.
  - *What it buys, so far.* At a Mooring, goods are sold for coin and bought with it, at the Mooring's usual loss (a coin is worth four Driftwood). A crew can be paid to finish clearing now, a coin for every five seconds saved.
  - *Everything is priced in it.* Every building (and so every upgrade, which is a multiple of the building's price), promoting a Roost, and a ship. The coin in a price rises steeply with what the thing is worth (0.07 times its materials' worth to the power one and a half, over four): a Hold is 15 coin, a Skydock 60, a ship 510, a Shipyard 1,520, and promoting a Roost to Windwrights 880. Four things stay free of coin: the Drift Net, Condenser, Sky Garden and Roost, so that a settlement with an empty purse and nobody in it can always get its first taxpayers. Challenges pay coin as well as goods. Clearing blockers, landing kits and raising sail are still paid in goods.
- **The lee.** A Windbreak (in open sky the wind is what limits a house) lets every Roost downwind of it house a quarter more people. Its lee is three tiles wide and three deep, and a tile deeper with each level. Every island has its own wind, from one side all year round, shown by white arrows off that coast; a Roost upwind of a Windbreak or beside it gets nothing (the owner's idea, 2026-12-07; before that it reached two tiles all round). It needs workers like any workplace, so a Well beside one Roost is a loss and a Well among several is a gain. Being in reach of two does no more than one. Home is nine tiles square to leave room for this. Decided 2026-12-02 at the owner's suggestion, after Anno.
- **Upgrading.** Two identical buildings merge into one of the next level. The result makes more than the pair on one tile, costs an upgrade fee in goods, and needs more workers than the pair did.
- **Layout.** A building beside one that makes its input gets a bonus. A top-level building lifts its neighbours. Buildings move freely.
- **Switching off.** Any producing building can be switched off and on.
- **The Keelstone.** Sits behind the deepest blockers and takes deliveries of goods in stages. Rigging it does not finish the island. It makes the island fully yours (section 9).
- **Drift Crates.** While the app is open, a crate arrives about every 90 seconds: a box under a balloon, drifting in on the wind and hanging over the island. One at a time; never while away. Tapped, it opens for goods. Carried onto a blocker a crew is clearing, it takes time off the clear instead. That is the only way to hurry a clear: coin cannot (decided 2026-12-10; paying coin made clearing instant).

What differs between islands is their size, their nodes, and how costly their blockers are. That is what makes one island a mine and another a meadow.

## 8. The sky: finding islands

- You begin knowing only your own island. The rest is cloud.
- A **Skydock** lets you build ships. A ship's price rises with each one you own.
- **Scouting.** Send a ship in a direction and choose how far. It costs supplies for the crew, more for a longer trip, and takes real time whether or not the app is open. It returns with a **sighting**, or with nothing.
- A sighting tells you what the island's ground is good for, how far it is, and what landing there will take.
- Islands are on their own paths around the Heart. What is in reach is a fact about now, which is why Expedition islands pass and are gone.

A scout finds the nearest unknown island within its range, but only sees what its ground is good for if it turns back right where the island lies. A long sweep is the cheap way to learn that something is out there; a second trip at the right distance, or a landing made blind, is what it costs to know what.

## 9. Taking and holding an island

Nothing forbids going to a sighted island. Three costs stand in the way:

1. **Landing.** A ship must carry a landing kit: a stock of goods the home island gives up. The kit becomes the new island's first supplies, along with a small landing party who need no housing.
2. **The island itself.** It is almost entirely blocked, and its blockers cost more than those at home.
3. **Distance.** Every trip there takes time, and you have few ships.

Every island has a **Keelstone**: the heavy heart that holds it together, buried somewhere under its blockers. Until it is dug out and rigged, the island wanders, and every trip to or from it takes twice as long because ships have to find it again each time. Rigging it is the step from foothold to holding, and it is what lets the island be steered (see Bringing an island home). Home's Keelstone is what other islands are made fast to, so it has to be rigged before anything can join.

### The decision this creates

A ship is buildable early, priced in basic goods, so it can be afforded early only by starving everything else.

- **Expand early:** a thin home, but new resources sooner.
- **Build up first:** a comfortable home, and expansion from strength, but your people wait longer for what home cannot provide.

Neither should be clearly right. This is checked with bots once the world layer exists.

## 10. Routes

- A **route** assigns a ship to carry one chosen good from one of your islands to another, and optionally a different good on the way back.
- A ship carries a fixed load. It loads what is there, travels, unloads what fits, and repeats.
- Routes run while the app is closed.
- Ships are scarce on purpose. Which good each ship carries is a standing decision, revisited every time the economy shifts.

### What things are built from

People need food and water; buildings need materials. Nothing is paid for in a magic currency.

- **Driftwood** builds the basics and clears the first blockers. Every island can net it.
- **Ingots** frame anything big: upgrades to levels 3 and 4, Rockfall, a second ship, an island's sails. Ore is only on Iron Ridge.
- **Sailcloth** and **Rigging** fit out later ships and clear Stormwall. Mistcotton is only on Mist Meadow.

So a supply chain is not only how you keep people content. It is how you build at all past the first stage, which is the reason to go looking for the island that has what home lacks.

### Bringing an island home

The world never finished forming. The player finishes it, one island at a time.

- An island whose Keelstone is rigged can be **fitted with sails** and sailed home. The sails are paid for from that island's own stock, so they have to be made there or shipped there.
- The crossing is slow, and the island keeps working on the way. One island sails at a time.
- On arrival it is **joined** to the home island for good: one piece of land, one store, one workforce. Buildings on either side of the join are neighbours like any others.
- The player chooses which edge of home it joins and where along that edge. This is permanent and decides what ends up next to what.
- What the newcomer brings: its land and ground, its buildings and blockers, its stock and people, its storage, its landing party, and the right to build whatever could be built there.
- Ships that served it now serve home. A route between the two ends, with its cargo landed.

Why both ships and joining: ships are how you reach and feed an island you do not yet hold firmly. Joining is the reward for holding it. There is always a farther island that still needs ships, so the logistics never go away while home keeps growing.

**The decision this creates:** keep paying for a route with scarce ships, or pay once for sails and free the ship. And which island first.

Not designed yet: whether higher tiers of citizen should need a home of a certain size; whether very distant islands can be moved at all.

### Passing ships

Traders drift past home every few hours and wait most of a day. Each asks for a delivery of something you make, sized to how much of it all your islands turn out, and pays half as much again in whatever home is shortest of.

- They only ever pay in goods your islands could make. A trader turns a surplus into a shortage filled; it is never a way round going to find new ground.
- Deliveries come from home's stock and can be made a part at a time.
- Two wait at most. One you have no use for can be sent away to make room.

This is the daily reason to come back once the chains are built, and it keeps working however large the world gets, because orders grow with production. There is no reset anywhere in the game: the world and the people in it are kept.

### Renown

Renown is what the long game is played for: earned a little at a time, spent on things that are kept for good.

- **Earned** by serving a passing ship (1) and by bringing an island home (3).
- **Spent** on perks, each with several levels that cost more each time: another clearing crew at home, ships that carry more, ships that travel faster, passing ships that pay more, and room for more passing ships to wait.

This replaces the tech tree of the first version of the game. There are no branches to choose between and nothing is locked out: only an order to buy things in.

### The endless sky

The charted islands run out; the sky does not. Once every charted island has been found, a scout sent as far as it can go always finds another, which nobody made by hand. Each is further out, more heavily blocked and asks more of its Keelstone than the last. They can be landed on, worked and brought home like any other, and there is no limit to how large home may grow.

The same world always holds the same islands, in the same order.

## 11. Expeditions

A temporary island, the same for everyone, lasting about three days: an island on a faster path passing close before it drifts out of reach. Everyone starts from zero. Players are grouped into brackets and ranked by goods delivered. This is the only race in the game. Full detail is in `04-events-and-monetization.md`.

## 12. Theme and presentation

### The setting: the Unfinished World

*From the owner's idea, 2026-12-01. Replaces the original "the surface world is gone, left vague".*

There is no planet. There is the **Heart**: something small, dark and immensely heavy. Around it, where a world should have formed, the land never came together. It circles the Heart in thousands of pieces, from pebbles to islands a day's walk across, and it never will come together, because this close to the Heart its pull tears apart anything that tries to grow large.

The pieces share one thing: the **Girdle**, a great ring of air that the Heart holds along the same path. It is thickest in the middle, where the islands are, and thins to nothing above and below. Cloud, rain and storm all happen inside it. Everything alive lives inside it.

The Skyward Clans do not think of their islands as floating. To them the islands are simply the world, and the idea of ground that goes on in every direction is a children's story.

**What is real in this, and what is licence.** A body that orbits close to something dense cannot hold itself together or merge with its neighbours: that is the Roche limit, and it is why Saturn has rings where a moon might have been. A ring of gas held along an orbit is also real, though the real ones are thin. Larry Niven's *The Integral Trees* worked out a breathable one in detail. The licence taken here: a ring of air this thick would need something to keep replenishing it, and a small island would have almost no gravity of its own. The game treats islands as having ordinary ground underfoot and does not explain it. The aim is a world that feels reasoned, not one that would pass review.

**What the setting gives the game.** None of this changes a rule; it explains rules that already exist.

| In the game | In the world |
|---|---|
| Islands are separate and small | They are pieces of a world that could not form |
| Blockers: cloud, overgrowth, rock, storm | Weather and debris of the Girdle, settled on unclaimed land |
| Driftwood, the basic material | The world never came together, so the air between islands is full of what should have been land: timber and wreckage, caught with nets |
| The Keelstone | The heavy heart of an island, buried under its blockers. Rigged, it holds the island steady and lets it be steered. Unrigged, the island wanders and every trip there takes twice as long |
| Scouting | Islands are on different paths, so what is near you has to be found, and changes |
| Expeditions last about three days | An island on a faster path passes close, and then it is gone. Everyone who wants it has the same few days |
| Ships and routes | No island has everything and nothing stays where it was, so supply needs ships |
| Tiers of citizen | Drifters cling on; Riggers make the rope and sail a sky town runs on; Windwrights build and fly the ships |
| Eras (later) | How far in toward the Heart the clans dare to settle |
| The late game | What the Heart is, and what it would take to finish the world |

**Things to keep true to it.**

- Nobody says "floating islands" or "the surface". There is no surface.
- Distance is measured in time: an island is "four days out and closing".
- The Heart is seen, not explained, until late. It should be visible low in the sky from the first island.
- Down is toward the Heart. Storms come up from below.

### Tone and look

Warm and hopeful, not grim. Wooden platforms, brass, rope bridges, airships with sails, drifting cloud. The Unfinished World is beautiful and nobody in it thinks of it as broken.

Presentation rules that follow from the pillars:

- Blockers must be readable at a glance: family, cost and hint.
- A building's level must be visible without tapping it.
- Goods should be seen moving. Short animations from producer to consumer are enough.
- The return summary is the most-seen screen in the game and deserves the most polish.

## 13. Names

Display names follow pillar 6. Code keeps its original identifiers.

| Generic | In Skybound | Why |
|---|---|---|
| Settlers | **Drifters** | Just arrived, just surviving |
| Artisans | **Riggers** | The rope, net and sail makers a sky town runs on |
| Engineers | **Windwrights** | They build and fly the ships |
| Dwelling | **Roost** | Where sky people live |
| Warehouse | **Hold** | A ship's word for storage |
| Observatory | **Crow's Nest** | Where you look out from |
| Trading Post | **Mooring** | Where visiting ships tie up |
| Workshop | **Riggery** | Where rigging is made |
| Cloth | **Sailcloth** | What cloth is for up here |
| Tools | **Rigging** | Rope, blocks and tackle |
| Cotton | **Mistcotton** | Grows only in Mist Meadow |

## 14. What is out of scope

- Finishing an island and leaving it. Islands are kept.
- A final victory or an ending. One may be added later if the game earns it.
- Dynasty simulation: aging, marriage, children, relationships.
- Merging goods or citizens. Only buildings merge.
- Real-time multiplayer, clans, chat.

## 15. What is not designed yet

These were designed for the old structure and need rethinking before they are built:

- **Tech tree, relics and leaders.** They assumed a reward for completing each island. They need a new source (milestones are the likely one) and a new purpose.
- **Eras.** Likely to become how far in toward the Heart you have settled, with each era adding a tier.
- **Windwrights and Lampkeepers:** their needs and chains.
- **How Expedition rewards feed the main game.**
