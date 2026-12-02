# Skybound

A merge-idle strategy game for phones, set on floating islands. Build production chains to feed your citizens, merge buildings to fit a small grid, choose which blockers to break through, and compete in timed Expeditions.

**Status (2026-12-01):** a working web prototype of an earlier design. The design was reworked on this date; the documents below describe where the project is going. No code for the new design exists yet. The next step is milestone M0 in the roadmap.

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

## Running the current prototype

```bash
cd apps/mobile
npm install
npm run web          # development server in a browser
npx tsc --noEmit     # type-check
npx expo export --platform web   # production web build into dist/
```

The web screen (`src/screens/IslandScreen.web.tsx`) is the up-to-date one. The native screen is far behind and will be rebuilt in M0 and M1.

## Repository layout

```
apps/mobile/   Expo app (React Native, TypeScript, Zustand)
docs/          Design, architecture and plan
```

The target layout, with a separate simulation package, is in `docs/05-technical-architecture.md`.
