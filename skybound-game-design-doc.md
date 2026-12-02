# Skybound: Game Design Document

> **Superseded on 2026-12-01.** The current design is in [`docs/01-game-design.md`](docs/01-game-design.md). This file is the original concept, kept for history.

**Version:** 0.1 (Concept Phase)  
**Last Updated:** January 2025  
**Author:** Scott (with Claude brainstorming)

---

## Table of Contents

1. [Overview](#overview)
2. [Core Concept](#core-concept)
3. [Theme & Setting](#theme--setting)
4. [Core Gameplay Loop](#core-gameplay-loop)
5. [Production Chains](#production-chains)
6. [Island System](#island-system)
7. [Merge Mechanics](#merge-mechanics)
8. [Dynasty & Character System](#dynasty--character-system)
9. [Era Progression (Prestige)](#era-progression-prestige)
10. [Events & Choices](#events--choices)
11. [Monetization](#monetization)
12. [Technical Approach](#technical-approach)
13. [MVP Roadmap](#mvp-roadmap)
14. [Future Features](#future-features)
15. [Inspirations](#inspirations)

---

## Overview

**Skybound** is a mobile idle/city-builder hybrid with dynasty management elements. Players build a civilization across floating islands in the sky, managing production chains, merging buildings to upgrade them, and guiding a ruling family across generations.

**Genre:** Idle + City Builder + Dynasty Management  
**Platform:** iOS & Android  
**Target Session Length:** 2-10 minutes (with longer sessions possible)  
**Monetization:** Free tier + Premium subscription ($15-20/year)

### Elevator Pitch

> "You're not just building a city—you're building a bloodline. Guide your sky clan across floating islands, manage intricate production chains, and shape your dynasty through generations. When your ruler dies, their heir takes over. Your choices echo through time."

### Core Pillars

1. **Satisfying Production Chains** (Anno 1800) — Watch resources flow through interconnected systems
2. **Meaningful Characters** (Crusader Kings 3) — Rulers with personality who live, age, and die
3. **Tactile Merge Mechanics** (Gold & Goblins) — Something satisfying to DO every session
4. **Persistent Progression** (Idle games) — Progress even when you're away

---

## Core Concept

### The Hook

Most idle city builders are soulless number farms. Skybound is different because:

- **Characters matter** — Your Skychief has traits that change gameplay. When they die, you feel it.
- **Chains feel alive** — Resources visibly flow between islands via airships
- **Choices have weight** — Events force decisions that ripple forward
- **Legacy persists** — Each generation builds on the last

### What Makes It Different

| Other Idle Games | Skybound |
|------------------|----------|
| Numbers go up | Systems interact |
| Characters are decorative | Characters affect gameplay |
| Reset = start over | Reset = new generation |
| Tap to collect | Merge to optimize |
| Single resource | Production web |

---

## Theme & Setting

### The World

The surface world is gone—flooded, corrupted, or simply abandoned (left intentionally vague). Humanity survives on floating islands in the sky. Your people are the **Skyward Clans**, descendants of those who escaped upward.

### Visual Style

**Inspiration:** Bioshock Infinite meets Studio Ghibli

- Warm, inviting colors (not grimdark)
- Wooden platforms, rope bridges, brass fixtures
- Airships with billowing sails
- Clouds drifting past
- Windmills, water condensers, hanging gardens
- Day/night cycle with gorgeous skies

### Tone

Hopeful survival. The surface is gone, but the sky is beautiful. There's danger (storms, rivals, scarcity) but also wonder.

---

## Core Gameplay Loop

### The 5-Minute Session

1. **Open app** → See what accumulated while away
2. **Check for problems** → Any bottlenecks? Unhappy citizens?
3. **Merge** → Combine buildings/resources/workers for upgrades
4. **Handle event** → Make a choice if one is pending
5. **Optimize** → Adjust one production chain or assign a worker
6. **Close app** → Production continues

### The 30-Minute Session

All of the above, plus:
- Plan and build new structures
- Discover or develop new islands
- Manage family members
- Research new technologies
- Work toward era advancement

### The Satisfaction Loop

```
Place buildings → Watch resources flow → Bottleneck appears →
Solve bottleneck → Efficiency improves → Citizens upgrade →
New demands appear → Build new chains → Repeat
```

---

## Production Chains

### Design Principles

1. **Visible Flow** — See resources moving, not just numbers ticking
2. **Bottlenecks Create Tension** — One broken link cascades
3. **Chains Deepen Over Time** — 2 steps early, 5+ steps late game
4. **Convergence Points** — Best buildings need multiple inputs
5. **Citizen Tiers Gate Complexity** — New chains matter when citizens demand them

### Resource Categories

**Tier 1: Raw Materials**
- Cloud Wisps (water source)
- Timber (rare sky trees)
- Sky Stone
- Wind Essence
- Sky Ore
- Cloud Cotton
- Sunfruit

**Tier 2: Processed Goods**
- Fresh Water
- Planks
- Stone Blocks
- Bottled Gales
- Metal Ingots
- Cloth
- Rations

**Tier 3: Crafted Items**
- Lanterns
- Tools
- Airship Parts
- Furniture
- Aether Lamps
- Sky Coffee

**Special Resources**
- Aether Crystals (late-game power source)
- Stormglass (rare building material)
- Cloudweave (luxury goods)

### Chain Examples

#### Basic Chain (Early Game)
```
Cloud Wisps → Condenser → Fresh Water → Citizens
```

#### Medium Chain (Mid Game)
```
Sky Ore → Smelter → Metal Ingots ─┐
                                   ├→ Lantern Works → Lanterns → Artisans
Oil Blooms → Press → Lamp Oil ────┘
```

#### Complex Chain (Late Game)
```
Metal Ingots → Forge → Gears ──────────┐
                                        ├→ Precision Workshop → Tools → Engineers
Glass → Lens Grinder → Lenses ─────────┘
```

### Full Chain Web (Simplified)

```
                                    ┌─────────────────────────────────┐
                                    │           CITIZENS              │
                                    │  Settlers → Artisans → Engineers│
                                    └────────────────┬────────────────┘
                                                     │ consume
                    ┌──────────────┬─────────────────┼─────────────────┬──────────────┐
                    ↓              ↓                 ↓                 ↓              ↓
                  Water         Rations           Clothes          Lanterns        Tools
                    ↑              ↑                 ↑                 ↑              ↑
                Condenser      Sky Garden          Loom          Lantern Works   Workshop
                    ↑              ↑                 ↑              ↑    ↑        ↑    ↑
              Cloud Wisps       Water +         Cloud Cotton    Ingots  Oil   Gears  Lenses
                              Sunfruit Seeds        ↑              ↑      ↑      ↑      ↑
                                                 Cotton         Smelter Press  Forge  Grinder
                                                 Fields            ↑      ↑      ↑      ↑
                                                                Sky Ore  Oil   Ingots  Glass
                                                                        Blooms
```

### Citizen Tiers & Demands

| Tier | Needs | Unlocks |
|------|-------|---------|
| **Settlers** | Water, Rations | Basic buildings |
| **Artisans** | + Clothes, Lanterns | Advanced buildings, research |
| **Engineers** | + Tools, Aether Lamps, Coffee | Grand projects, airship upgrades |
| **Ascended** (late game) | + Luxury goods | End-game content |

---

## Island System

### Island Types

| Island | Purpose | Key Buildings |
|--------|---------|---------------|
| **Homestead** | Starting island, housing | Homes, gardens, wells |
| **Quarry Isle** | Sky stone mining | Quarries, stone cutters |
| **Orchard Isle** | Food production | Farms, orchting, food storage |
| **Foundry Isle** | Metalwork | Smelters, forges, workshops |
| **Dock Isle** | Airships, trade | Shipwright, hangars, trade post |
| **Storm Isle** | Dangerous but rich | Aether collectors, hazard pay |
| **Sanctuary Isle** | Religion, authority | Temple, monument, archives |
| **Market Isle** | Trade hub | Markets, warehouses |

### Island Discovery

- Start with 1 island (Homestead)
- Build/upgrade airships to discover new islands
- Some islands are far (require better airships)
- Storm Isles require special tech to access safely
- Each discovery is a choice: which island type to settle?

### Airship Routes

- Airships visually carry goods between islands
- Routes can be prioritized ("Send all metal to the shipwright")
- Route speed affected by:
  - Airship quality
  - Windcaller's traits
  - Weather events
  - Legacy perks

---

## Merge Mechanics

### What Can Be Merged

**Buildings:**
```
2x Level 1 Condenser → Level 2 Condenser (+50% output)
2x Level 2 Condenser → Level 3 Condenser (+50% more, smaller footprint)
2x Level 3 Condenser → Level 4 Condenser (+50% more, auto-distributes)
```

Max level buildings gain qualitative bonuses, not just bigger numbers.

**Resources:**
```
3x Cloud Wisps → 1x Dense Wisp → Produces 2x water when processed
```

Trade-off: Process raw materials slowly OR merge first for better yields.

**Workers/Citizens:**
```
2x Settler → 1x Artisan (if supply chain supports them)
2x Artisan → 1x Engineer (if supply chain supports them)
```

Citizens aren't just consumers—they're resources you upgrade.

### Merge Strategy

- Random merging = slow progress
- Strategic merging = optimization game
- "Do I merge these two condensers, or build a second water chain?"
- Merge opportunities appear naturally as duplicates accumulate

---

## Dynasty & Character System

### The Ruling Family

Instead of one character, you have a **Skyward Council**:

| Role | Responsibility | Affects |
|------|----------------|---------|
| **Skychief** | Overall ruler | Authority, events, legacy |
| **Quartermaster** | Production | Chain efficiency, storage |
| **Skywright** | Construction | Build speed, island discovery |
| **Windcaller** | Airships & trade | Route speed, trade profits |
| **Keeper** | Citizens | Happiness, upgrade speed |

Start with just the Skychief. Unlock council seats as you expand.

### Character Stats

Three core stats:
- **Insight** — Research, discovery, smart decisions
- **Vigor** — Speed, work output, health/lifespan
- **Presence** — Authority, happiness, events

### Trait Categories

**Personality Traits (affect playstyle):**

| Trait | Bonus | Drawback |
|-------|-------|----------|
| Ambitious | +20% XP gain | Stress if not promoted |
| Content | No stress | -10% XP gain |
| Greedy | +15% gold | -10 Authority for temples |
| Generous | +15 Authority | -15% gold |
| Paranoid | Event warnings | Council friction |
| Trusting | +20% council efficiency | No warnings |
| Reckless | +25% airship speed | Crash chance |
| Cautious | No crashes | -15% airship speed |

**Skill Traits (direct bonuses):**

| Trait | Effect |
|-------|--------|
| Windborn | +20% airship speed |
| Stoneshaper | +20% construction speed |
| Chainmaster | +15% production efficiency |
| Cloudtouched | +25% water collection |
| Orator | +20% citizen happiness |
| Merchant's Eye | +25% trade profits |
| Iron Constitution | +10 years lifespan |
| Keen Mind | +30% research speed |

**Congenital Traits (inherited):**

| Trait | Effect | Inheritance |
|-------|--------|-------------|
| Genius | +3 all stats | 30% |
| Strong | +2 Vigor | 40% |
| Beautiful | +2 Presence | 40% |
| Frail | -2 Vigor | 25% |
| Dull | -2 Insight | 25% |

### Starting Character Selection

Choose from 3 founders:

**The Visionary**
- Stats: Insight 8, Vigor 4, Presence 5
- Traits: Keen Mind, Ambitious
- Bonus: Start with one tech researched

**The Survivor**
- Stats: Insight 4, Vigor 8, Presence 5
- Traits: Iron Constitution, Cautious
- Bonus: Extra starting resources

**The Captain**
- Stats: Insight 5, Vigor 5, Presence 7
- Traits: Windborn, Reckless
- Bonus: Better starting airship

### Acquiring Family Members

**Marriage:**
- Offers arrive from other sky clans
- Candidates show: stats, traits, dowry
- Presence affects offer quality

**Children:**
- Born over time
- Inherit traits from parents
- Become adults at age 16
- Shaped by choices during childhood

**Recruitment:**
- Drifters/refugees appear via events
- Can be adopted (costs Authority)
- Can marry into family

### Child Development

At key ages, make choices:

**Age 5 — Education:**
> "What should young Sera study?"
> - The Workshops → Chainmaster likely
> - The Docks → Windborn likely
> - The Archives → Keen Mind likely
> - Free exploration → Random trait, higher stats

**Age 10 — Personality:**
> "Sera hoards supplies in her room."
> - Punish → Less Greedy, maybe Resentful
> - Teach sharing → May become Generous
> - Praise foresight → Likely Greedy, +1 Insight

**Age 14 — Mentor:**
> "Who guides her apprenticeship?"
> - The Quartermaster → Inherits their skill trait
> - A visiting trader → Chance of rare trait
> - Train her yourself → Stat bonus, no extra trait

### Relationships

Characters have opinions (-100 to +100):

| Value | Status | Effect |
|-------|--------|--------|
| -100 to -50 | Hostile | Sabotage, plots |
| -50 to -20 | Cold | Reduced efficiency |
| -20 to +20 | Neutral | No effect |
| +20 to +50 | Friendly | +10% efficiency |
| +50 to +100 | Devoted | +25% efficiency |

Affected by: family ties, trait compatibility, events, favoritism.

### Aging & Death

- Characters age in compressed real-time
- Stats decline after 50
- Death possible after 60 (modified by traits)
- Death triggers succession

### Succession

Choose next Skychief from candidates:
- Direct heirs have strong claims (80% Authority retained)
- Extended family has weak claims (50% Authority retained)
- Family opinion affects transition smoothness

---

## Era Progression (Prestige)

### Eras

| Era | Theme | Key Unlocks |
|-----|-------|-------------|
| **Survival** | One island, scraping by | Basic buildings, first airship |
| **Expansion** | Multiple islands, trade | Bridges, trade routes |
| **Foundation** | Civilization forming | Stone buildings, temple |
| **Ascendancy** | Thriving nation | Luxury goods, rivals |
| **Dominion** | Sky empire | Aether tech, grand projects |

### Advancing an Era

Requires milestones:
- Population threshold
- Buildings constructed
- Tech researched
- Authority level
- Resource stockpiles

### What Resets

- Buildings
- Resources
- Islands (back to 1)
- Non-bloodline council members

### What Persists

- Skychief (or chosen heir)
- 1-2 chosen family members
- Legacy perks
- Unlocked technologies
- Trait "library"

### Dynasty Focus (Per-Era Choice)

When advancing:
> "Choose your dynasty's focus this era:"
> - **Exploration** — Discover islands 50% faster, +20% consumption
> - **Consolidation** — +30% island output, expansion costs doubled
> - **Innovation** — 2x research speed, -25% construction speed
> - **Dominion** — Authority gains doubled, rivals appear faster

### Legacy Perks

Spend Renown on permanent bonuses:

**Windmaster Legacy**
1. Airships +10% speed
2. Crashes -50%
3. Unlock: Sky Clipper
4. Trade +20%
5. Unlock: Flagship

**Stoneblood Legacy**
1. Construction +10%
2. Buildings -10% cost
3. Unlock: Floating Foundation
4. Buildings +20% durability
5. Unlock: Grand Monument

**Chainbound Legacy**
1. Production +10%
2. Storage +25%
3. Unlock: Auto-Sorters
4. Convergence buildings +15%
5. Unlock: Master Forge

**Cloudborn Legacy**
1. Consumption -10%
2. Citizen upgrades +15%
3. Unlock: Sky Festival
4. Citizen cap +20%
5. Unlock: Ascended Citizens

**Bloodline Legacy**
1. Children +1 stat point
2. Positive traits +10% inheritance
3. Negative traits -20% inheritance
4. +5 years lifespan
5. Unlock: Twin births

---

## Events & Choices

### Event Types

**Character Events:**
> "Your heir has fallen in love with a merchant's daughter. She has Shrewd but comes from a rival clan."
> - Allow marriage → Heir gains Shrewd, rival relations improve
> - Forbid → Heir gains Stressed, no entanglement
> - Arrange different marriage → Heir resentful, you pick traits

**Crisis Events:**
> "A fierce storm approaches! Your Storm Isle collectors are vulnerable."
> - Evacuate workers → Lose 3 days production, workers safe
> - Risk it → 70% fine, 30% workers injured/killed
> - Emergency reinforcement → Costs resources, 95% safe

**Opportunity Events:**
> "A drifter airship carries refugees from a fallen island."
> - Welcome them → +workers, -Authority (short term)
> - Turn away → No change
> - Demand tribute → +resources, possible conflict later

**Dynasty Events:**
> "Your Quartermaster (your brother) accuses the Windcaller (your wife) of skimming trade profits."
> - Investigate → Takes time, truth revealed, relationships shift
> - Side with brother → Wife furious, brother loyal
> - Side with wife → Brother furious, wife loyal
> - Dismiss both claims → Both slightly resentful

### Event Frequency

- 1-2 minor events per day (real-time)
- 1 major event per week
- Events queue if not addressed (max 3)
- Some events have timers

---

## Monetization

### Free Tier

- Full gameplay
- 1 save slot
- Ads after certain actions (skippable)
- Standard offline accumulation (8 hours max)

### Premium ($15-20/year)

- No ads
- 3 save slots
- Extended offline (24 hours)
- Exclusive cosmetics (airship skins, building styles)
- Cloud save backup
- Early access to new features

### What We DON'T Do

- No pay-to-win
- No premium currency
- No energy timers
- No paid speed-ups
- No loot boxes

Premium is convenience and cosmetics only. Free players can experience everything.

---

## Technical Approach

### Platform

- React Native (cross-platform iOS/Android)
- Shared backend for cloud saves

### Stack (Tentative)

- **Frontend:** React Native + TypeScript
- **State Management:** Redux or Zustand
- **Backend:** Spring Boot (Scott's wheelhouse)
- **Database:** PostgreSQL
- **Auth:** Firebase Auth (simple)
- **Cloud Saves:** Firebase or custom

### Offline Handling

- Game state saved locally
- Calculations run on app open to "catch up"
- Server validates for cloud saves
- Anti-cheat: server-side validation for leaderboards (if added)

### Performance Considerations

- Efficient chain calculations (don't recalc every frame)
- Asset lazy loading
- Compressed sprites
- Background work limits for battery

---

## MVP Roadmap

### Version 0.1 — Core Loop (6-8 weeks)

**Goal:** Is the basic loop fun?

- 1 island
- 5 building types
- 1 simple chain (Wisps → Water → Citizens)
- Merge buildings to upgrade
- Offline accumulation
- Basic UI

**No:** Characters, events, eras, multiple islands

### Version 0.2 — Expansion (4 weeks)

**Goal:** Does multi-island work?

- 2-3 islands
- Airship connecting them
- 8-10 buildings
- 2-3 chains with convergence
- Storage limits
- Bottlenecks matter

### Version 0.3 — Characters (6 weeks)

**Goal:** Do characters add meaning?

- Skychief with traits
- Traits affect production
- Basic aging/death
- Heir selection
- 1-2 trait types

### Version 0.4 — Depth (6 weeks)

**Goal:** Is dynasty management engaging?

- Full council (5 roles)
- Child development choices
- 5-10 event types
- Relationships (basic)
- Marriage system

### Version 0.5 — Progression (4 weeks)

**Goal:** Does prestige feel rewarding?

- Era advancement
- Legacy perks (1 tree)
- Tech unlocks
- Dynasty focus

### Version 1.0 — Polish (4-6 weeks)

- All legacy trees
- Full event library
- Balance pass
- Tutorial
- Sound/music
- App store assets
- Bug fixes

**Total estimated time: 6-9 months**

---

## Future Features

### Post-1.0 Ideas

**Rival Clans:**
- AI-controlled competing dynasties
- Diplomatic relations
- Trade agreements or conflicts
- Marriage alliances across clans

**Sky Pirates:**
- Random raids on trade routes
- Defend or pay tribute
- Can hire them against rivals

**Weather System:**
- Seasons affect production
- Storms threaten islands
- Weather prediction tech

**Grand Projects:**
- Wonder-style buildings
- Multi-era construction
- Massive bonuses when complete

**Multiplayer (way later):**
- Async trading between players
- Clan alliances
- Competitive leaderboards (opt-in)

**Narrative Campaign:**
- Structured story mode
- Specific scenarios
- Character-driven plot

---

## Inspirations

| Game | What to Steal |
|------|---------------|
| **Anno 1800** | Production chains, visual flow, citizen tiers |
| **Crusader Kings 3** | Characters, traits, dynasty, events, succession |
| **Civilization** | Tech tree, era progression, "one more turn" |
| **Gold & Goblins** | Merge mechanics, mobile-friendly dopamine |
| **Bioshock Infinite** | Skybound aesthetic |
| **Studio Ghibli** | Warmth, wonder, hopeful tone |

---

## Open Questions

Things to figure out during development:

1. **Pacing:** How fast should time pass? 1 year = 1 day? Adjustable?
2. **Difficulty:** Should there be difficulty settings? How punishing are bad choices?
3. **Tutorial:** How much hand-holding? Players hate long tutorials.
4. **Notifications:** What's worth pinging the player about?
5. **Session length:** Are we optimizing for 2-minute or 20-minute sessions?
6. **Art style:** Detailed or stylized? 2D or 2.5D?
7. **Sound:** How important is audio for an idle game?

---

## Appendix: Name Ideas

- Skybound
- Skyward Clans
- Cloudborne
- The Sky Throne
- Aether Dynasty
- Floating Kingdoms
- Sky Legacy
- Among the Clouds
- The Last Ascent
- Windborne

---

*This document will evolve. Update it as decisions are made.*

*Now go build the Play Tracker first. This'll be here when you're ready.*
