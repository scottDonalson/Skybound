# Skybound

A merge-idle strategy game for phones, set on floating islands. Build production chains to feed your citizens, merge buildings to fit a small grid, choose which blockers to break through, and compete in timed Expeditions.

**Status (2026-12-01):** a working web prototype of an earlier design, plus the foundations for the reworked design (milestone M0 in the roadmap: workspace, simulation and content packages, tests, CI, and a Skia map spike). M0's exit test passed on the author's phone. M1 (the core loop: two playable islands) is built and passes its automated checks, but has not yet been run on a phone or playtested.

## Documentation

Read in this order.

| Document | What it covers |
|---|---|
| [`docs/01-game-design.md`](docs/01-game-design.md) | What the game is: pillars, rules, glossary, scope |
| [`docs/02-strategy-and-balance.md`](docs/02-strategy-and-balance.md) | The decisions players make, the numbers behind them, how to test balance |
| [`docs/03-content-era-1.md`](docs/03-content-era-1.md) | Goods, buildings, islands, blockers, tech, relics and leaders for Era 1 |
| [`docs/04-events-and-monetization.md`](docs/04-events-and-monetization.md) | Sprints, Expeditions, what is sold, fairness and compliance |
| [`docs/05-technical-architecture.md`](docs/05-technical-architecture.md) | Target code structure, simulation design, backend, what happens to existing code |
| [`docs/06-roadmap.md`](docs/06-roadmap.md) | Ten milestones from here to a live game, each with an exit test |
| [`docs/07-launch-and-live-ops.md`](docs/07-launch-and-live-ops.md) | Metrics, soft launch, event calendar, running it afterwards |
| [`docs/08-decisions-and-risks.md`](docs/08-decisions-and-risks.md) | Decisions the owner still has to make, and the risk register |

Older documents, kept for history:

- [`skybound-game-design-doc.md`](skybound-game-design-doc.md): the original concept (v0.1). Superseded by `docs/01-game-design.md`.
- [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md): what the current prototype contains.

## Working in the repository

Install once from the repository root (npm workspaces):

```bash
npm install
```

| Command | What it does |
|---|---|
| `npm run check` | Type-check every workspace and run all unit tests |
| `npm test` | Unit tests only (Vitest) |
| `npm run typecheck` | Type-check only |
| `npm run balance` | Bots play every island and the results are checked against the balance rules |
| `npm run web` | The earlier prototype in a browser (the reworked game is phone only for now) |
| `npm run mobile` | The game on a phone through Expo Go (port 8082) |

The Expo scripts use port 8082 because the default, 8081, is taken on the author's machine by the PostgreSQL tools' web server. The project tracks the latest stable Expo SDK (currently 58); see `docs/05-technical-architecture.md`.

On a phone the app is the reworked game: `apps/mobile/src/game/`. In a browser it is still the earlier prototype (`apps/mobile/src/screens/IslandScreen.web.tsx`), because the new map is drawn with Skia and is not set up for the web.

## Repository layout

```
apps/mobile/        Expo app (React Native, TypeScript, Zustand)
  src/game/         The reworked game: map, panels, save and game loop
packages/sim/       Pure simulation: rules, time, actions, derived view, replay
packages/content/   Game data: shared tables, islands as text maps, validation
tools/balance/      Bots, the balance report, and a timeline tracer
docs/               Design, architecture and plan
```

The reasoning behind this layout is in `docs/05-technical-architecture.md`.
