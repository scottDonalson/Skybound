# Skybound — Technical Architecture

**Date:** 2026-12-01 · Companion to `01-game-design.md`

Describes the target architecture and how to get there from the code as it stands at commit `1bd2702`. Library and platform details should be checked against current documentation when each piece is built.

---

## 1. Where the code is today

- One Expo app in `apps/mobile` (Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6, Zustand). Upgraded from SDK 54 on 2026-12-01.
- The game itself is in `apps/mobile/src/game/`, driven by `packages/sim` and `packages/content`. The rest of this section describes the earlier prototype, which the web build still shows.
- All game state and logic in `src/stores/gameStore.ts` (about 2,500 lines), persisted to AsyncStorage.
- Content defined as data in `src/config/`.
- Two screens: `IslandScreen.web.tsx` (current) and `IslandScreen.tsx` (native, far behind).
- Map drawn with `react-native-svg`; merging is tap-then-tap.
- No tests, no backend, no accounts. All timing uses the device clock.

## 2. Principles

1. **The simulation is a pure library.** No React, no storage, no clock, no randomness it does not own. Given the same run and the same actions, it produces the same result on a phone, in a test and on a server.
2. **Content is data.** Islands, buildings, blockers, tech, relics and events are files validated against a schema. Adding an event should not require a code change.
3. **Phone first.** The native app is the product. Web is a development convenience.
4. **Nothing competitive trusts the client.**
5. **Stay on the latest stable Expo SDK.** Expo Go on a phone only runs the current SDK, so falling behind stops the app from opening. Upgrade when a new SDK is released, and let `npx expo install --fix` choose the versions of React Native and the native libraries: those are the versions tested together. Being behind the newest release of an individual library is expected and fine. Everything outside Expo's set (test runner, schema library, tooling) tracks its own latest stable release.

## 3. Target layout

```
apps/
  mobile/            Expo app: screens, map renderer, input, storage, purchases
packages/
  sim/               Pure simulation and types
  content/           Game data and its schemas
tools/
  balance/           Bots and pacing reports (see 02-strategy-and-balance.md)
services/
  api/               Backend (from milestone M6)
docs/
```

Use npm workspaces from the repository root. `apps/mobile` currently has its own lockfile and there is no root `package.json`; that changes in M0.

## 4. The simulation (`packages/sim`)

**Updated 2026-12-01.** The simulation now has two layers. What follows in this section describes the **island** layer, which is unchanged in shape. Above it sits the **world** layer:

- `World`: every island you hold (each a `Run`), ships, sightings, and world time.
- `WorldDef`: the shared tables, the home island, the islands in the sky with their sector, distance and landing kit, and ship rules.
- `applyWorldAction(def, world, action)`: an island action wrapped with its island id, or a world action (build a ship, scout, land, set or recall a route).
- `advanceWorld(def, world, seconds, { viewing })`: runs every island forward together, stopping at each moment a ship arrives to move cargo or resolve a scout or landing. Only the island on screen counts the time as open-app time.
- `deriveWorld(def, world)`: each island's view, the people totals across islands, milestones, sightings and prices.

Two things the world layer does not have yet: an action log (so a world cannot be rebuilt from seed and log the way an island can), and a per-island profile for tech or relics, which are being redesigned.

### State

Two separate objects:

- **Profile:** permanent. Knowledge, Renown, tech, relics and their levels, era, leader, Aether, completed islands, settings.
- **Run:** one island in progress. Island id, seed, tiles, blockers, buildings, goods and caps, citizens by Dwelling, crews, Keelstone progress, elapsed seconds, action log.

A player has one Profile, one main Run, and at most one event Run.

### Interface

```ts
createRun(island: IslandDef, modifiers: Modifiers, seed: number): Run
applyAction(run: Run, action: Action): Result<Run, ActionError>
advance(run: Run, seconds: number): Run
derive(run: Run): Rates   // per-good rates, staffing, bottlenecks, for the UI
```

- `Modifiers` is the flattened effect of tech, relics, leader and event rules. The simulation never reads the Profile directly, which is how Expeditions can apply only relics.
- `Action` is a small tagged union: build, move, merge, promote, startClear, cancelClear, deliver, trade, collect.

### Time

- `advance` works in whole seconds and never reads the clock. The app passes in elapsed time.
- Between state changes, every rate is constant. `advance` therefore jumps from one breakpoint to the next (a store fills or empties, a clear finishes, a population threshold is crossed) and does not loop per second. Eight hours offline is a handful of steps.
- Keep a simple per-second stepper as a reference implementation. A test asserts both give the same result.

This replaces the tick replay in `processOfflineProgress` and removes the class of bug fixed in `1bd2702`, where actions wrote back a stale snapshot of state.

### Determinism

- Randomness comes from a seeded generator stored in the Run.
- Avoid `Math.pow`, `Math.exp` and similar inside the simulation, or replace them with lookup tables; their results are not guaranteed identical across JavaScript engines. Basic arithmetic is.
- Round goods to a fixed precision at defined points so client and server cannot drift.

### Action log

Every accepted action is appended with the run time at which it happened. A Run can be rebuilt from its seed and log. The server uses this to verify Expedition scores; it also makes bug reports reproducible.

## 5. Content (`packages/content`)

- One file per island, plus tables for buildings, recipes, blockers, tech, relics, leaders and event templates.
- Validated at build time and at load with a schema library (for example Zod).
- A content version number is stored in every Run so a save made under old data can be migrated or finished under its original rules.
- Event definitions can also be fetched from the server, so a new Expedition does not need an app release.
- All player-facing text goes through a string table from the start, even with only English, so localisation is possible later.

## 6. The app (`apps/mobile`)

### State

Zustand stays, reduced to a thin holder for `{ profile, run, eventRun }` and UI state. Store actions call `applyAction` and replace the Run. All game rules live in the simulation.

### Game loop

- While open: on a timer, call `advance(run, elapsedSinceLast)`.
- On resume or cold start: wait for the save to load, then `advance` by the time away, capped at the offline cap, and show the return summary from the difference.
- Negative elapsed time (clock set backwards) is treated as zero.
- Drift Crates: `advance` takes a flag saying whether the time passed with the app in the foreground. Only foreground time moves the crate timer, and the timer stops while a crate is waiting. Offline catch-up always passes false.

Loading must finish before the first `advance`. The current native path calls `initializeGame` on mount without waiting for storage; fix this in M0.

### Map rendering

- Move the map to `@shopify/react-native-skia`. One canvas, sprites drawn from atlases, far fewer nodes than the current SVG tree.
- Gestures with `react-native-gesture-handler`, animation with `react-native-reanimated`: drag to move, drag onto a twin to merge, tap for details, pinch and pan on large grids.
- Touch picks what is drawn, not the ground tile. Buildings are tested front to back against their drawn outline, so a building can be grabbed by its roof even when its base is hidden behind another. The first spike tested the ground tile and players had to guess where a hidden base was (found on device, 2026-12-01).
- A dragged building keeps the offset it was grabbed at; the drop target is the tile under its base, shown by a highlight (green merge, yellow move, red invalid).
- A one-finger drag that starts on a building picks it up; starting on empty ground pans the map.
- Panels, menus and the return summary stay ordinary React Native views.
- The existing SVG sprites are reference art; their shapes can be redrawn in Skia or exported to an atlas.

Expect to need a development build of the app rather than the stock Expo Go client once native modules such as purchases are added.

### Performance budget

- 60 frames per second on a mid-range phone with a full 9×9 grid.
- Cold start to playable in under three seconds.
- Resume after eight hours away in under 200 ms of simulation time.

### Saves

- Local save: Profile and Run snapshots plus the log since the snapshot, with a schema version and migrations (the existing `migrate` pattern is kept).
- Save on every accepted action, debounced, and on backgrounding.
- Cloud save from M6: last write wins with a server timestamp, and a prompt when the local and cloud saves have diverged.
- The current save format (`skybound-game-storage-v9`) is not migrated. The redesign is a fresh start; no players exist yet.

## 7. Backend (`services/api`, from M6)

### Responsibilities

- Accounts: anonymous on first launch, linkable to Apple or Google sign-in.
- Cloud save.
- Server time.
- Event schedule and definitions.
- Brackets, score submission, verification, leaderboards, reward grants.
- Purchase validation and entitlements.

### Recommendation and alternative

| | TypeScript on a managed platform | Spring Boot and PostgreSQL |
|---|---|---|
| Score verification | Imports `packages/sim` directly | Needs a separate Node verifier, or the simulation ported to Java |
| Operations | Hosted database, auth and functions | Self-managed service |
| Familiarity | New | The author's existing expertise |

**Recommendation:** TypeScript, so the same simulation code verifies scores. A hosted Postgres platform with authentication and server functions (Supabase is one example) covers every responsibility above. If Spring Boot is preferred, keep it for accounts, saves and leaderboards, and run verification as a small Node worker that imports `packages/sim`.

### Verification flow

1. Client joins an event; server returns the event definition, a seed and a signed start time.
2. Client plays locally and submits its action log and claimed score periodically and at the end.
3. Server replays the log with `packages/sim` using server time bounds. Actions timestamped in the future or outside the event are rejected.
4. The verified score goes on the leaderboard. A mismatch flags the account.

### Purchases, analytics, crashes

- Use a purchase service that handles both stores and server-side receipt validation (RevenueCat is the common choice) and avoid writing store integrations by hand.
- One analytics SDK and one crash reporter, chosen at M5. Events to record are listed in `07-launch-and-live-ops.md`.

## 8. Testing

- **Simulation unit tests:** every action's rules and error cases.
- **Equivalence test:** breakpoint `advance` equals the per-second reference over random runs.
- **Replay test:** a Run rebuilt from seed and log equals the original.
- **Content tests:** every island is completable by a bot; every recipe's inputs are producible on the islands that use it.
- **Balance reports:** the bots in `02-strategy-and-balance.md`, run in CI on content changes.
- **App:** a small number of end-to-end checks on a device (launch, merge, background, resume).

Use Vitest or Jest for `packages/sim`. Continuous integration runs type-check, tests and content validation on every push.

## 9. What happens to existing code

| Existing | Disposition |
|---|---|
| `config/buildings.ts`, `constants.ts` | Become `packages/content` tables; values retuned |
| Merge logic | Rewritten in `sim` with the new level table |
| `gameStore.ts` | Replaced by `sim` plus a thin store |
| Islands and airships | Islands become sequential Runs. Airships return in Era 2 as supply routes. |
| Prestige (Sky Essence) | Removed. Replaced by Knowledge, the Tech Tree and eras. |
| Research | Becomes the Tech Tree. Observatory becomes blocker scouting. |
| Expeditions (timed citizen trips) | Removed. The name is reused for competitive events. Artifacts become relics. |
| Trading | Kept as the Trading Post with fixed rates. Merchants and fluctuating rates removed. |
| Weather | Removed from the main game. Reused as Expedition modifiers. |
| Quests | Removed. Sprint milestone tracks cover the same need. |
| Achievements | Kept, rebuilt on the new stats late in development |
| SVG sprites and isometric components | Reference for the Skia renderer, then removed |
| `IslandScreen.web.tsx` | Kept running only as long as it is cheap to do so |
| `utils/offlineCalculator.ts` | Removed |

## 10. Build and release

- Expo Application Services (or equivalent) for native builds and store submission.
- Three environments: development, internal testing, production, each with its own backend project.
- Over-the-air updates only for fixes that do not change native code, and within store rules.
- The save schema version, content version and simulation version are reported with every crash and every score submission.
