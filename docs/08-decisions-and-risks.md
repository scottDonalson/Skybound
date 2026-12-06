# Skybound — Open Decisions and Risks

**Date:** 2026-12-01

The other documents make recommendations wherever a choice was needed. This one lists the choices that belong to the owner and the things most likely to go wrong.

---

## 1. Decisions needed

| # | Decision | Recommendation | Needed by | Detail in |
|---|---|---|---|---|
| 1 | Monetization model: A (original promises), B (sell time), or C (full genre model) | **Decided 2026-12-05: the hybrid.** B plus an event pass and timed offers; rewarded ads opt-in; no paid random chests at launch. Coin is buyable through the premium currency | M4, because it shapes event rewards | `04-events-and-monetization.md` §4 |
| 2 | Spending guardrails: per-event cap, confirmation thresholds | Adopt a per-event cap | M7 | `04-events-and-monetization.md` §4 |
| 3 | Backend: TypeScript on a managed platform, or Spring Boot | TypeScript, to share the simulation | M6 | `05-technical-architecture.md` §7 |
| 4 | Blockers cleared by paying goods, or by mergeable units | Goods and a crew; test in M1 | End of M1 | `02-strategy-and-balance.md` §6 |
| 5 | Where the art comes from: self-made, commissioned, or an asset pack | **Decided: self-made.** The owner makes it (2026-12-02), and wants the island in 3D so it can be turned freely, with the rooms inside buildings as flat pictures (2026-12-05). Open: which 3D tool, and how the game will draw models | M5 | `09-art-guide.md`, `06-roadmap.md` |
| 6 | The game's name | **Leading candidate (owner, 2026-12-05): Ventorum: The Unfinished World.** Fallback: Ventara: The Unfinished World. "Skybound" stays as the working title in the code and on screen until a trademark check is done | Before M5 | Risk R1 and the note under this table |
| 7 | Keep the web build alive | Only while it costs nothing | M0 | `05-technical-architecture.md` §9 |
| 8 | Launch scope: Era 1 only, or Eras 1 and 2 | Era 1 complete, Era 2 playable | M5 | `01-game-design.md` §8 |
| 9 | Soft-launch budget | Fix an amount in advance | M8 | `07-launch-and-live-ops.md` §2 |

**Decided on 2026-12-01, after the owner played the first prototype:**

- The goal of the game is raising your people across islands you keep. Nothing is a race except Expeditions.
- Upgrading raises output; it costs goods and people.
- Clearing a blocker gives a find.
- Other islands are found by scouting and are expensive to reach, never forbidden.
- Names come from life in the sky (Drifters, Riggers, Windwrights, Roost, Hold, Skydock).
- Decision 4 above (goods or mergeable units for blockers) is settled in favour of goods, with finds as the reward.

**Newly open:**

| # | Decision | Recommendation | Needed by |
|---|---|---|---|
| 10 | What milestones pay, and what replaces the tech tree, relics and leaders | Milestones pay permanent bonuses the player chooses between | M3 |
| 11 | How much a scout reveals before it is sent | Start with nothing; add hints if searching feels like guessing | M3 |

### The name (decision 6)

Chosen by the owner on 2026-12-05 after looking at some sixty candidates. The pattern is a coined or Latin main name with the setting as a subtitle, so the name can be distinctive and the subtitle can explain.

- **Ventorum: The Unfinished World.** Latin, "of the winds"; said ven-TOR-um. A web search on 2026-12-05 found no game, app or trademark of that name.
- **Ventara: The Unfinished World**, the fallback. No game or app found. There are 2025 US trademark applications for VENTARRA (double R) in toys and vehicles, which need a proper look because toys sit close to games.

Looked at and set aside, with the reason, so they are not gone over again:

| Name | Why not |
|---|---|
| Sky Settlers | A sky-island city builder of that name is on Steam (2024), and an older iPhone game used it |
| Vela | Vela Games is a studio in the same industry; a rewards app uses the name on Google Play |
| Velorum | A pending US application for VELORUM in the software class (serial 79441485, Velorum Labs S.L.) |
| Delos | The company in Westworld; Warner made a Westworld mobile game and defends those marks |
| Asteria | Shared with a Steam game and Bandai Namco's Tales of Asteria |
| Aeolia | Clear, but hard to say and to spell |

A web search is not a trademark search. Before any store presence is built on the name, it should be checked in the USPTO and EUIPO registers and on both app stores, ideally by a trademark attorney.

## 2. Risks

| # | Risk | Likelihood | Impact | Response |
|---|---|---|---|---|
| R1 | **The name.** A well-known entertainment company and game publisher trades as Skybound. A game with that name may face a trademark objection or store rejection. | Unknown; needs a proper search | High if it lands after launch | A replacement has been chosen (decision 6): Ventorum, with Ventara as the fallback. Have it checked properly before M5, then rename throughout. |
| R2 | The core loop is not fun | Medium | Fatal | M1 exists to find this out before anything expensive is built |
| R3 | Decisions collapse into one best strategy | Medium | High; it is the central pillar | Bots and pass conditions in `02-strategy-and-balance.md` §5 |
| R4 | Scope exceeds what one person can build | High | High | Milestone gates; Era 1 only if necessary; no feature outside these documents before launch |
| R5 | Art quality below what the market expects | High for a solo developer | High for installs | Budget for commissioned art; pick a style that is cheap to produce consistently |
| R6 | Too few players to fill brackets | Medium at launch | Medium | Smaller brackets, wider time windows; Sprints need no brackets |
| R7 | Cheating in Expeditions | Certain once there are rewards | Medium | Server replay verification from the first competitive event |
| R8 | Cost to acquire a player exceeds what a player earns | High; it is the norm | Decides whether this is a business | Measure in soft launch with a fixed budget; accept the hobby outcome if so |
| R9 | Monetization damages goodwill or breaks a regional rule | Low under option B | High | Option B; the compliance checklist; guardrails |
| R10 | Live operations burn out a solo developer | Medium | High | Data-driven events, a fixed weekly routine, a calendar that repeats |
| R11 | Phone performance of the map | Low after the Skia move | Medium | Performance budget tested in M0 |
| R12 | Client and server simulations disagree | Medium | High for events | Determinism rules and the replay test |
| R13 | Platform policy changes (purchases, ads, tracking) | Certain over time | Medium | Use maintained services for purchases and ads; re-check before each submission |
| R14 | Losing interest again, as happened after March 2026 | Real; it happened once | Fatal | Keep M1 small; play the game on the phone every day once it runs |
| R15 | A persistent multi-island economy is much more to build and tune than a string of levels | Certain | High | Three islands and two tiers until those play well; a world bot before more content |
| R16 | The first hour explains nothing about ships, and the game's purpose only appears once you have one | High | High | A first-time guide in M3; consider starting with a Skydock already built |

## 3. Assumptions these documents rely on

- The author is the only developer, with some budget for art and a small soft-launch test.
- The author's taste (Gold and Goblins, Anno 1800, Civilization) is shared by enough players to matter. This is untested until M8.
- No existing players or saves need to be preserved.
- English only at launch.

## 4. What has not been done

- No market research: no competitor teardown, no install or revenue estimates.
- No legal review of the name, the monetization model or store compliance.
- No playtest of any rule in these documents. Every number is a starting value.
- No cost estimate for art, servers or acquisition.
