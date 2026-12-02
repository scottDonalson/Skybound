# Skybound Implementation Status

**Last Updated:** March 2026
**Current Version:** 1.0 (Isometric Graphics)

---

## Version History

### V1.0 - Isometric 2D Graphics Overhaul (Current)
Converted from emoji-based grid to isometric 2D graphics with Stardew Valley / Age of Empires aesthetic.

**New Dependencies:**
- `react-native-svg: ^15.3.0`

**New Files Created:**

```
src/
  utils/
    isometric.ts                    # Coordinate conversion (gridToScreen, screenToGrid, depth sorting)

  sprites/
    index.ts
    types.ts                        # SpriteProps, TerrainProps, BuildingSpriteProps
    terrain/
      index.ts
      GrassTile.tsx                 # Isometric grass diamond with gradient
      WaterTile.tsx                 # Blue water with wave highlights
      ShoreTile.tsx                 # Beach/cliff edges (8 directions)
    buildings/
      index.ts
      WispCollectorSprite.tsx       # Cloud-catching tower
      CondenserSprite.tsx           # Water tank apparatus
      DwellingSprite.tsx            # Cozy house with chimney
      StorageSprite.tsx             # Wooden warehouse
      WorkshopSprite.tsx            # Crafting building with gear
      OreCollectorSprite.tsx        # Mining frame structure
      SmelterSprite.tsx             # Furnace with smoke effects
      CottonFieldSprite.tsx         # Farm with cotton plants
      LoomSprite.tsx                # Textile weaving machine
      AirshipDockSprite.tsx         # Dock with moored airship
      FarmSprite.tsx                # Berry garden
      ObservatorySprite.tsx         # Telescope tower
      TradingPostSprite.tsx         # Market stall with awning
      EmptyTileSprite.tsx           # Buildable spot indicator
    decorations/
      index.ts
      TreeSprite.tsx                # Pine, oak, palm variants
      RockSprite.tsx                # Small, medium, large, cluster variants

  components/isometric/
    index.ts
    IsometricViewport.tsx           # Container with auto-sizing
    IsometricIsland.tsx             # Main SVG with sky gradient background
    TerrainLayer.tsx                # Island terrain generation with shores
    BuildingLayer.tsx               # Depth-sorted building rendering
    IsometricTile.tsx               # Individual tile wrapper
```

**Files Modified:**
- `package.json` - Added react-native-svg
- `config/constants.ts` - Added `ISO_TILE_WIDTH`, `ISO_TILE_HEIGHT`, `ISO_TILE_DEPTH`, `USE_ISOMETRIC_VIEW`
- `utils/index.ts` - Export isometric utils
- `components/index.ts` - Export isometric components
- `screens/IslandScreen.web.tsx` - Conditional render with feature flag

**Feature Flag:**
```typescript
// config/constants.ts
export const USE_ISOMETRIC_VIEW = true;  // Set to false for classic emoji grid
```

**Technical Details:**
- Tile dimensions: 64x32px (2:1 isometric ratio)
- Depth sorting: Back-to-front rendering based on grid position
- All buildings support levels 1-4 with visual enhancements
- Touch/click events work through SVG elements

**Build Verified:** `npx expo export --platform web` succeeds (402 modules)

---

### V0.9 - Expeditions System
- Timed citizen adventures
- Expedition rewards

### V0.8 - Trading System
- Merchants and resource exchange
- Trading post building

### V0.7 - Quest and Mission System
- Quest tracking
- Quest panel UI

### V0.6 - Research Tree
- Technology unlocks
- Observatory building
- Research panel

### V0.5 - Weather System
- Weather effects on production
- Weather panel and notifications

### V0.4 - Farming System
- Farm building for sky berries
- Citizen efficiency boost from food

### V0.3 - Extended Production Chains
- Ore → Smelter → Ingots
- Cotton → Loom → Cloth

### V0.2 - Multi-Island System
- Multiple islands with airship travel
- Island selector UI
- Airship panel

### V0.1 - Core Loop
- Basic buildings (Wisp Collector, Condenser, Dwelling, Storage)
- Merge mechanics (buildings combine to level up)
- Offline accumulation
- Resource system

---

## Current Architecture

```
apps/mobile/src/
  config/
    constants.ts          # Game balance, grid sizes, isometric settings
    buildings.ts          # Building definitions and costs
    weather.ts            # Weather configuration
    research.ts           # Tech tree
    quests.ts             # Quest definitions
    trading.ts            # Merchant/trade config
    expeditions.ts        # Expedition definitions

  types/
    index.ts              # Core types (Building, Position, Resources)
    island.ts             # Island types
    weather.ts            # Weather types
    research.ts           # Research types
    quests.ts             # Quest types
    trading.ts            # Trading types
    expeditions.ts        # Expedition types
    prestige.ts           # Prestige/era types
    achievements.ts       # Achievement types

  stores/
    gameStore.ts          # Zustand store - all game state

  utils/
    isometric.ts          # Coordinate conversion
    mergeLogic.ts         # Building merge calculations
    offlineCalculator.ts  # Offline progress

  sprites/                # V1.0 - SVG sprite components
    terrain/
    buildings/
    decorations/

  components/
    buildings/            # Building menu, tiles
    resources/            # Resource bar
    islands/              # Island selector, airship panel
    isometric/            # V1.0 - Isometric rendering
    weather/
    research/
    quests/
    trading/
    expeditions/
    prestige/
    achievements/

  screens/
    IslandScreen.web.tsx  # Main game screen
    IslandScreen.tsx      # Mobile version
```

---

## Next Steps

The plan that used to be here (V1.1 isometric polish, V1.2 portraits, V2.0 dynasty) was dropped on 2026-12-01 when the design was reworked.

- What the game is now: [`docs/01-game-design.md`](docs/01-game-design.md)
- What gets built next: [`docs/06-roadmap.md`](docs/06-roadmap.md), starting at M0
- What happens to each system listed above: [`docs/05-technical-architecture.md`](docs/05-technical-architecture.md), section 9

Since this file was written: type errors were fixed, the unused `DraggableBuilding` component was removed, and the weather-stats, offline-cap and unreachable-achievement bugs were fixed (commits `4920b59`, `1bd2702`).

---

## Build Commands

```bash
# Install dependencies
cd apps/mobile && npm install

# Run development server
npm start

# Build for web
npx expo export --platform web

# Output in: apps/mobile/dist/
```

---

## Notes

- Game state persists in AsyncStorage
- All game logic unchanged by V1.0 graphics update
- Isometric view is purely visual - same underlying grid system
- Feature flag allows instant rollback to emoji grid if needed
