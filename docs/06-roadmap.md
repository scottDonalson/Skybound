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

## M2. The world — built, not yet played

**Goal:** find out whether the real game is worth playing: raising Drifters into Riggers across islands you find, take and supply.

**Built (in the `m2` branch, uncommitted):**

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
- [x] 90 unit tests; scripted runs through the whole path and through a join; bundles for Android

**Not done:**

- [x] A bot that plays the whole world (`npm run balance:world`), comparing leaving home early, late and never
- [x] A first-time guide: one suggestion at a time, never required, can be switched off
- [x] Playtest shortcuts: fill storage, rig a Keelstone, bring a sailing island in
- [x] Pacing through all current content: the world bot lands on Iron Ridge at about 2 hours, joins it at about 18, and joins Mist Meadow at about 44. Ships take an hour to build, islands sail for 8 hours per unit of distance, and Mist Meadow's landing kit needs Ingots
- [x] Finds only pay out goods the island could make itself
- [x] The world bot plays the whole chain: ships what each island cannot make, raises Riggers, and brings both islands home
- [ ] After the second join there is nothing left to do: about two days of content for a player who never stops
- [ ] Tuning: the upgrade fee looks too low; nothing about ships, kits or the new islands has been tuned
- [ ] Milestones pay nothing
- [ ] Joining has not been seen on a phone. Sail prices and crossing times are first guesses.

**Exit test**

- The owner plays for a week on their phone and wants to keep going.
- They can say why they are playing, and it is about their people.
- Expanding felt like their decision: they can describe a moment of choosing between going and staying.
- The world bot shows neither expand-early nor build-up-first is clearly faster.

**If it fails:** change the rules and repeat. Do not build M3 on hope.

## M3. Depth and direction

**Goal:** enough game to last weeks, and a clear sense of where it is going.

**Scope**
- Windwrights and their chain; a Shipyard for better ships.
- More sky: south and west, and a far island.
- Milestone rewards, and whatever replaces the tech tree (to be designed: `01-game-design.md`, section 15).
- A first-time guide for the first hour.
- The People view as a proper screen.
- Optional partial information from scouting.

**Exit test:** a new player reaches Riggers without help, and the owner is still finding decisions in week three.

## M4. Solo events

**Goal:** prove timed runs before building a server for them.

**Scope**
- A self-contained event island beside the world. The island rules already run on their own, which is what the M1 bots use.
- Sprint: 24 hours, a milestone track, device clock.
- Three templates defined as data.

**Exit test:** the owner plays three Sprints and the last hour of each feels tense. A new template can be added by editing data only.

## M5. Production quality

**Goal:** it looks, sounds and feels finished. The largest milestone, and the one most likely to need outside help.

**Scope**
- Art direction and assets for the Unfinished World: tiles, buildings at four levels, blockers, Keelstones, ships, the sky.
- The Heart visible in the sky.
- Animation, sound, music.
- A polished return summary and World screen.
- Settings and accessibility. Performance to budget. Crash reporting. Analytics.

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
