# Skybound — Launch and Live Operations

**Date:** 2026-12-01 · Covers milestones M8 and M9 in `06-roadmap.md`

The numeric targets in this document are proposed starting points based on common rules of thumb for free-to-play mobile games. They are not measurements, and they should be replaced with real benchmarks for the genre when soft launch is planned.

---

## 1. What to measure

### Analytics events

Record these from M5 onward. Every event carries app version, content version, island or event id, and time since install.

| Area | Events |
|---|---|
| Onboarding | Tutorial step reached, first merge, first clear, first Keelstone delivery, Homestead complete |
| Sessions | Start, end, length, time since last session, offline time collected |
| Decisions | Build, merge (with levels), clear started (family, ring, alternatives on the frontier), promote, deliver, trade |
| Progress | Island complete (time, optional objectives), tech bought, relic gained and equipped, leader chosen |
| Events | Joined, milestone reached, final rank, bracket size |
| Money | Offer shown, purchase started, completed, failed, refunded; rewarded ad offered, watched |
| Health | Crash, load time, frame drops, save conflict |

The decision events double as design feedback: if 95% of players clear the cheapest blocker every time, D2 is not working.

### Core numbers

| Measure | Meaning | Proposed target for widening release |
|---|---|---|
| Day 1 retention | Share of new players who return the next day | 35% or better |
| Day 7 retention | Share who return a week later | 12% or better |
| Day 30 retention | Share who return a month later | 4% or better |
| Sessions per active day | — | 4 or more |
| Homestead completion | Share of installs who finish island 1 | 60% or better |
| Event join rate | Share of eligible active players who join an Expedition | 50% or better |
| Event return rate | Share of event players who join the next one | 60% or better |
| Paying share | Share of monthly active players who buy anything | Measure first; set a target after |
| Revenue per install against cost per install | Whether paid growth is possible at all | Revenue must exceed cost within a period you can fund |

The last row decides whether this is a business or a hobby that pays for its servers. Both are acceptable outcomes; know which one it is before spending on acquisition.

## 2. Soft launch plan

1. **Closed test.** Friends and a small recruited group through the stores' testing programmes. Goal: crashes and confusion, not numbers.
2. **Limited-country release.** A few English-speaking countries that are smaller than the main target market. Organic installs plus a small paid test.
3. **Iterate in this order:** the first ten minutes, then the reason to come back on day two, then event fairness, then monetization. Fixing them out of order wastes work.
4. **Widen** only when the targets in section 1 hold for two consecutive weekly cohorts.

Decide the paid-test budget before starting and do not exceed it. The purpose is information.

## 3. Event calendar

A cadence one person can sustain, assuming templates are data (see `05-technical-architecture.md`).

| Day | Event |
|---|---|
| Tuesday | Sprint (24 h) |
| Thursday | Sprint (24 h) |
| Friday to Monday | Expedition (72 h) |

- Start with six Expedition templates and eight Sprint templates and rotate. Vary the modifier to make a repeat feel new.
- Add one new template a month.
- Every fourth Expedition is a larger themed one with a unique cosmetic.

### Weekly routine

- Monday: review the weekend Expedition: join rate, rank by spending, flagged accounts, complaints.
- Midweek: content work.
- Thursday: check the coming Expedition's definition on the test environment and run the bots on it.

## 4. Content pipeline

To add an island or event template:

1. Write the definition in `packages/content`.
2. Schema validation passes.
3. Bots complete it; the balance report is within the bands in `02-strategy-and-balance.md`.
4. Play it once on a device.
5. Publish (app release for islands; server for events).

## 5. Store presence

- Name and trademark cleared (see `08-decisions-and-risks.md`).
- Icon, screenshots and a short preview video that show a merge and a blocker being cleared in the first three seconds.
- Description that names the genre plainly: merge, idle, strategy, events.
- Test at least two icons and two first screenshots where the stores allow it.

## 6. Support and community

- A support email and an in-app link that attaches the account id and versions.
- A public place for players to talk (a Discord server is the usual choice) once there are players. Event routes and bracket results are what they will discuss.
- A short public note with every update listing what changed.
- A written policy for cheating and refunds before the first Expedition, not after the first dispute.

## 7. Operating as a business

Get professional advice on each of these; they vary by country.

- The legal entity that publishes the game and holds the store accounts.
- Tax on store revenue, including sales tax handled or not handled by each store.
- Privacy law obligations for the countries of release.
- Terms of service and privacy policy.

## 8. After launch

In priority order, driven by data:

1. Whatever is hurting retention most.
2. Era 2.
3. More event templates and a second event type if join rates are high.
4. Clans or cooperative events, if the audience is large enough to fill them.
5. Eras 3 to 5.
