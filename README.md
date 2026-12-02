# Skybound

A merge-idle strategy game for phones, set on floating islands. Build production chains to feed your citizens, merge buildings to fit a small grid, choose which blockers to break through, and compete in timed Expeditions.

**Status (2026-12-01):** a working web prototype of an earlier design, plus the foundations for the reworked design (milestone M0 in the roadmap: workspace, simulation and content packages, tests, CI, and a Skia map spike). M0's exit test passed on the author's phone. No game rules for the new design exist yet; they start in M1.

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
| `npm run balance` | Run the headless balance tool |
| `npm run web` | The current prototype in a browser |
| `npm run mobile` | Expo development server for a phone (port 8082) |
| `npm run spike` | The M0 map spike (Skia, pan, zoom, drag-to-merge) on a phone |

The Expo scripts use port 8082 because the default, 8081, is taken on the author's machine by the PostgreSQL tools' web server. The project tracks the latest stable Expo SDK (currently 58); see `docs/05-technical-architecture.md`.

The web screen (`apps/mobile/src/screens/IslandScreen.web.tsx`) is the up-to-date prototype. The native screen is far behind and is rebuilt in M1.

## Repository layout

```
apps/mobile/        Expo app (React Native, TypeScript, Zustand)
  src/spike/        M0 map renderer and gesture spike
packages/sim/       Pure simulation (M0: seeded random numbers only)
packages/content/   Game data and schemas (M0: island layout schema, spike island)
tools/balance/      Headless bots and pacing reports (M0: skeleton)
docs/               Design, architecture and plan
```

The reasoning behind this layout is in `docs/05-technical-architecture.md`.
