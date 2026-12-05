# Skybound — Events and Monetization

**Date:** 2026-12-01 · Companion to `01-game-design.md`

Section 4 contains a decision that is the owner's to make. Nothing here is legal or financial advice; store rules and consumer law must be checked at the time of launch.

---

## 1. Why events

The author's own spending in this genre happens in competitive events. Events also solve two design problems: they give experienced players a reason to return after the main islands are done, and they turn the invest-or-cash-in decision (D5) into a contest.

## 2. Event types

| Type | Length | Competition | Cadence | Needs a backend |
|---|---|---|---|---|
| **Sprint** | 24 hours | None. A milestone track. | One or two a week | No |
| **Expedition** | About 72 hours | Brackets and a leaderboard | Weekly, over the weekend | Yes |

Sprints ship first because they need no server.

### Sprint rules, as built

- A fresh island and 24 hours on the device's clock, starting when the player chooses. The world carries on alongside.
- A **twist** changes the rules for that island (Gale Season: Drift Nets ×2).
- A **ship** moored at the island takes deliveries without limit. Each template says which goods it takes and what each scores. What is loaded is gone, so every delivery is weighed against building with it.
- A **track** of eight score thresholds pays Renown and basic goods into the world. Never metal or anything else home cannot make.
- When the clock runs out the score stands; rewards reached can still be collected.
- Templates are data. They come round in order.

## 3. Expedition rules

### Structure

- A temporary island defined by a template: grid, blocker layout, nodes, and one **modifier** that changes how it plays ("Gale Season: Drift Nets ×2, Ore Veins are rare").
- Everyone starts from zero at the moment they join. The clock is the event's, not the player's: joining late means less time.
- The objective is an **Expedition Ship** that accepts deliveries without limit. Score is the weighted total delivered.
- Tech does not apply. Leaders do not apply. The three equipped relics do, with levels capped at the bracket's cap.

### Brackets

- 30 to 50 players each.
- Formed from players who joined in the same time window, with similar relic power and similar recent spending.
- The purpose of matching on spending is that a free player competes against free players. Winning without paying must be possible in every bracket.

### Rewards

- **Milestone track:** score thresholds, available to everyone, paying Knowledge, relic chests and a little Aether. A committed free player should reach about 70% of it.
- **Rank rewards:** top 1, top 3, top 10, top half. Relic chests of rising rarity and a cosmetic for first place.
- **Expedition Pass (paid):** a second reward on each milestone.

### What makes it strategic

- A fixed clock makes D5 exact: every hour of investment must pay back before the end.
- The modifier changes which chain is strong, so the main game's habits do not transfer directly.
- Blocker layouts are identical for everyone, so results are comparable and routes get discussed.
- Boosts are limited per event and their timing matters: a production boost is worth most when the economy is largest.

### Fairness and cheating

- Event time comes from the server.
- The server replays each player's action log through the same simulation and rejects scores it cannot reproduce (see `05-technical-architecture.md`).
- No bots presented as players. If brackets cannot be filled, shrink them.

## 4. Monetization: the decision

The original design document made five promises: no pay-to-win, no premium currency, no energy timers, no paid speed-ups, no loot boxes. Earning money the way Gold and Goblins does breaks four of them. This has to be chosen deliberately.

| | A. Original | B. Sell time (recommended) | C. Full genre model |
|---|---|---|---|
| Premium currency | No | Yes (Aether) | Yes |
| Paid speed-ups | No | Yes | Yes |
| Paid power in events | No | Indirect: time, a second crew, the Pass | Direct: relic chests |
| Random paid items | No | No. Chests are earned only. | Yes, with published odds |
| Subscription | Yes | Optional | Optional |
| Ads | Skippable interstitials | Rewarded, opt-in only | Rewarded, opt-in only |
| Revenue potential | Lowest | Middle | Highest |
| Risk to goodwill and compliance | Lowest | Low | Highest |

**Recommendation: B.** It monetizes the moment the author already pays for (wanting to win an event that is nearly over) without selling randomised power. Moving from B to C later is possible. Moving from C back to B is not, because players will have paid for what is being removed.

**Decided 2026-12-05: the hybrid model.** Option B, plus an event pass and timed offers, without paid random items at launch. In full:

1. A premium currency (Aether) bought with money and spent on speed-ups and on coin.
2. Rewarded ads, always the player's choice: to double what was earned while away, finish a clearing, or open another crate.
3. An event pass: a paid track of rewards beside the free one for each event.
4. Timed offers: a starter pack, and a bundle when a player is stuck.

Paid random chests are left out at launch. They can be added later if the numbers justify it; they cannot be taken away once people have paid for them. Nothing here is built yet (M7).

**The owner's position (2026-12-05):** open to whichever model the genre has shown to work best, and sees coin as a reason for players to spend. That removes the objection to option C on principle; what is left is the practical difference between B and C, which is paid random items. Those earn the most in this genre and carry the most risk: several countries restrict or require disclosure for them, and both stores require published odds. The decision is still to be made before M7, and B then C remains the order that cannot go wrong, because B can become C but not the reverse.

**Coin and money.** Coin (`01-game-design.md` section 7) is the currency everything in the game is priced in, earned from people's tax. It can be sold under either B or C. The usual way in this genre is not to sell the earned currency directly but to sell the premium one (Aether here) and let it be turned into coin at a rate that grows with the player's own income, so that a purchase is always worth the same amount of play time however far along they are. Coin already suits this: it is one purse, needs no storage, and upkeep can never drain it, so nothing bought can be lost by being away.

### What is sold under option B

| Product | What it does | Notes |
|---|---|---|
| Aether packs | Premium currency | Standard price ladder |
| Time skips | Finish a clear or add an hour of production | Priced in Aether |
| Expedition crew | A second crew for the current Expedition | One per event |
| Expedition Pass | Second reward track for one event | Likely the main earner |
| Starter pack | One-time bundle: Aether and a rare relic of the buyer's choice | Shown after island 2 |
| Patron (subscription) | No ads needed for ad rewards, offline cap +4 h, one extra relic loadout slot, cosmetics | Carries over the original Premium idea |
| Cosmetics | Building skins, airship sails, Keelstone styles | No gameplay effect |

### Rewarded ads

Opt-in only, never interrupting play:

- Double an offline collection.
- A 30-minute production boost, limited per day.
- One free time skip per day.
- Double the contents of a Drift Crate (see `01-game-design.md`, section 7).

### Promises that are kept

- No energy system. You can always play.
- Every island, building, tech and relic can be earned without paying.
- No purchase is randomised (option B).
- No forced ads.
- Free players are bracketed with free players.

### Guardrails to consider

The author describes their own play in this genre as addiction. Players like that are who this model earns from, so decide in advance how far it goes:

- A cap on Aether spent per Expedition.
- Purchase confirmation for anything above a set price.
- No countdown offers aimed at a player who is losing rank.
- Clear pricing: show what an Aether cost is in real money at the point of spending.

## 5. Economy of permanent currencies

| Currency | Earned from | Spent on | Purchasable |
|---|---|---|---|
| Knowledge | Completing islands, optional objectives, event milestones | Tech Tree | No |
| Renown | Completing islands, event rank | Nothing; it is a level | No |
| Relics | Ruin chests, event rewards | — | No (option B) |
| Aether | Milestones, achievements, purchase | Time skips, crew, Pass, cosmetics | Yes |

Keep Knowledge unpurchasable. It is the Civ-style progression, and selling it would sell the main game.

## 6. Compliance checklist

Verify each against current platform policy and applicable law before submission.

- All digital goods sold through the platform's in-app purchase system.
- Odds published for any randomised paid item (only relevant under option C).
- Subscription terms, price and renewal shown before purchase; restore purchases supported.
- Privacy policy; store data-collection disclosures completed accurately.
- Advertising consent and tracking permission where required.
- Age rating answered accurately. The game is not directed at children.
- Refund and support contact published.
- Regional rules on randomised items and on minors' spending reviewed for each launch country.

## 7. What to measure

- Share of players who join an event, and who return for the next one.
- Share of event players who buy anything; revenue per event.
- Pass purchase rate.
- Milestone completion distribution for free players (target about 70% of the track).
- Rank distribution by spending within a bracket. If payers always take the top three, bracketing is not working.
