# Skybound — Roadmap

**Date:** 2026-12-01 · Starting point: commit `1bd2702` on `master`

Ten milestones from the current prototype to a live game. Each has a goal, a scope, an exit test and a size. Sizes are relative (S, M, L, XL); no calendar estimates are given because they depend on hours per week, which are not known.

A milestone is done when its exit test passes, not when its scope list is ticked.

---

## Summary

| # | Milestone | Question it answers | Size |
|---|---|---|---|
| M0 | Foundations | Can the new structure run on a phone? | M |
| M1 | Core loop prototype | Is one island fun? | L |
| M2 | Economy depth | Do tiers, workforce and layout add decisions? | L |
| M3 | Meta progression | Does a sequence of islands pull you forward? | L |
| M4 | Solo events | Is a timed run exciting without a leaderboard? | M |
| M5 | Production quality | Does it look and feel like a real game? | XL |
| M6 | Backend and Expeditions | Does competition work and stay fair? | XL |
| M7 | Monetization | Will anyone pay, and does it stay fair? | M |
| M8 | Soft launch | Do strangers come back? | L |
| M9 | Launch and live operations | Can one person keep it running? | Ongoing |

**Two gates where the project should stop and reconsider:** after M1 (is it fun) and after M8 (do the numbers work).

---

## M0. Foundations

**Goal:** the new structure exists and runs on a real phone.

**Scope**
- Root workspace; `packages/sim`, `packages/content`, `tools/balance` created.
- Test runner and continuous integration (type-check, tests).
- Native development build installed on the author's phone.
- Skia spike: a 9×9 grid of placeholder sprites, pan and zoom.
- Gesture spike: drag a sprite onto another and detect the drop.
- Save loading awaited before the first simulation step.

**Exit test:** a 9×9 grid renders at 60 frames per second on the author's phone, and dragging one tile onto another fires a merge callback.

**Not in scope:** any game rules.

**Progress (2026-12-01)**
- [x] Root workspace with `packages/sim`, `packages/content`, `tools/balance`
- [x] Test runner (Vitest) and CI workflow (`.github/workflows/ci.yml`)
- [x] Skia spike: 9×9 grid, pan and pinch-zoom (since replaced by the real map, `apps/mobile/src/game/IslandMap.tsx`)
- [x] Gesture spike: drag a building onto its twin; merge callback fires
- [x] Save loading awaited before the first tick (`useStoreHydrated`)
- [x] Upgraded to Expo SDK 58 so the app opens in the current Expo Go
- [x] Exit test run on the author's Android phone in Expo Go (2026-12-01): 61 fps with all 36 buildings on the 9×9 grid and up to 121 fps on the 120 Hz display; pan, zoom, move and 21 merges worked
- [ ] Native development build: deferred. Expo Go is enough until a native module outside it is needed (purchases, in M7 at the latest)

**M0 exit test: passed.**

## M1. Core loop prototype

**Goal:** find out whether the core loop is fun. This is the most important milestone.

**Scope**
- Simulation: tiles, blockers with frontier and hints, one crew, buildings with the level table, rising prices, merge, free movement, storage caps, Settlers with needs and Workforce, Beacon with stages.
- `advance` with the per-second reference only. Offline progress works.
- Content: Homestead and Iron Ridge.
- App: map, drag-merge, build menu, blocker sheet, Beacon sheet, basic return summary. Placeholder art.
- The Sprawler, Stacker and Balanced bots.

**Exit test**
- The author plays both islands on their phone over a week and wants to keep going.
- At least three of decisions D1, D2, D3 and D5 came up unprompted and had no obvious answer.
- Neither pure-strategy bot is fastest on both islands, and the bot that mixes strategies beats both. (Reworded during M1: the original "no single bot is fastest on both islands" contradicted the requirement that the mixed bot should win.)
- The questions in `02-strategy-and-balance.md` section 6 have answers.

**If it fails:** change the rules and repeat M1. Do not proceed to M2 on hope.

**Progress (2026-12-01)**
- [x] Simulation rules with 42 unit tests, including replay from seed and action log
- [x] Homestead and Iron Ridge, with content validation
- [x] Sprawler, Stacker and Balanced bots; all bot pass conditions hold (`npm run balance`)
- [x] Phone screens: map with drag-merge and move, build menu, blocker panel, Beacon panel, building panel with on/off, welcome-back summary, island-complete screen, playtest menu (skip time, restart)
- [x] Type-checks and bundles for Android
- [ ] Run on a phone. None of the M1 screens has been launched on a device yet.
- [ ] The week of play, and answers to the section 6 questions

**Not done in M1, deliberately:** tutorial prompts, art, sound, Drift Crates, adjacency, promotion. The web build still shows the earlier prototype.

## M2. Economy depth

**Goal:** the Anno layer.

**Scope**
- Artisans, promotion, tiered Workforce.
- Adjacency and level 4 auras; level 3 recipes.
- Nodes, Warehouse, Trading Post, Observatory.
- Breakpoint `advance` and the equivalence test.
- Content: Cotton Fields, Tinker's Reach, Drift Market.
- `derive` drives a bottleneck display ("Looms are short of Cotton").
- Drift Crates.

**Exit test:** each island's bottleneck moves at least twice during a bot run, and the author can say what the hard decision on each island was.

## M3. Meta progression

**Goal:** the Civilization layer.

**Scope**
- Profile separated from Run. Island map and progression.
- Knowledge, Tech Tree (four tiers), Renown.
- Relics: chests, levels, loadout of three.
- The Skyspire capstone; era change; leader choice.
- Optional objectives.
- First-time tutorial on Homestead.
- Remaining bots and the full balance report.

**Exit test:** Era 1 is completable start to finish; bots confirm pacing targets within a factor of two; each tech branch is best-first on at least one island.

## M4. Solo events

**Goal:** prove timed runs before building a server for them.

**Scope**
- Event Run alongside the main Run. Event templates and modifiers in content.
- Sprint: a 24-hour island with a milestone track, on the device clock.
- Three Sprint templates.
- A local event schedule.

**Exit test:** the author plays three Sprints and the last hour of each feels tense. A new template can be added by editing data only.

## M5. Production quality

**Goal:** it looks, sounds and feels finished. The largest milestone, and the one most likely to need outside help.

**Scope**
- Final art direction and assets: tiles, buildings at four levels, blockers, Beacon, interface.
- Animation: goods moving, merge, clear, Beacon stages.
- Sound and music.
- Polished return summary.
- Settings, accessibility (text size, colour-blind safe blocker families, reduced motion).
- Performance to budget. Crash reporting. Analytics.
- Rebuilt achievements.

**Exit test:** five people who have never seen the game finish Homestead without help, and a screen recording could pass as a store preview.

## M6. Backend and Expeditions

**Goal:** competition.

**Scope**
- Accounts, cloud save, server time.
- Event service: schedule, definitions, brackets, submission, verification by replay, leaderboards, rewards.
- Expedition interface: bracket list, rank, milestone track, results.
- Three Expedition templates.
- Abuse handling: flagged accounts, score removal.

**Exit test:** a closed test with at least one full bracket of real players completes an Expedition; a deliberately tampered client is rejected; the same account works on two devices.

## M7. Monetization

**Goal:** the model chosen in `04-events-and-monetization.md` works end to end.

**Scope**
- Purchase integration and server validation.
- Aether, time skips, Expedition crew, Expedition Pass, starter pack, Patron.
- Rewarded ads.
- Spending-aware bracketing and any guardrails chosen.
- Store listing, privacy policy, compliance checklist.

**Exit test:** a real purchase and refund complete correctly on both platforms in the test environment; the compliance checklist is fully ticked; store review passes.

## M8. Soft launch

**Goal:** find out whether strangers stay.

**Scope**
- Release in a small number of countries.
- A small paid acquisition test to get a few hundred to a few thousand installs.
- Weekly Expeditions on the real schedule.
- Tune first-session flow, pacing and event rewards from data.

**Exit test:** the retention and event targets in `07-launch-and-live-ops.md` are met, or there is a clear, tested path to them.

**If it fails:** the usual causes are the first ten minutes, the day-two reason to return, or events that are not winnable. Fix and re-test; widen release only when the numbers hold.

## M9. Launch and live operations

**Scope**
- Worldwide release.
- Era 2 content.
- An event cadence one person can sustain: the calendar in `07-launch-and-live-ops.md`.
- Regular balance reports as content is added.

---

## Order of risk

The plan is ordered so the cheapest tests of the biggest unknowns come first:

1. Is the loop fun? (M1, before any art or server exists)
2. Does it sustain a long game? (M2, M3)
3. Are timed runs exciting? (M4, before a backend exists)
4. Only then the expensive work: art (M5), server (M6), store (M7).

## What can run in parallel

- Art direction exploration can start during M2.
- The trademark check on the name (see `08-decisions-and-risks.md`) should happen before M5.
- Backend choice can be made any time before M6.
