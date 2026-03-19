import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Building,
  BuildingType,
  Resources,
  ResourceCaps,
  ResourceType,
  Position,
  LEVEL_MULTIPLIERS,
  Island,
  Airship,
  DEFAULT_ISLANDS,
  UNLOCKABLE_ISLANDS,
} from '../types';
import {
  BUILDINGS,
  BASE_STORAGE,
  STORAGE_CAPACITY_PER_LEVEL,
} from '../config/buildings';
import {
  STARTING_RESOURCES,
  STARTING_CITIZENS,
  MAX_OFFLINE_MS,
  MAX_BUILDING_LEVEL,
  ISLAND_GRID_SIZES,
  AIRSHIP_TRAVEL_TIME_MS,
  AIRSHIP_CARGO_CAPACITY,
} from '../config/constants';

interface GameStore {
  // State
  buildings: Building[];
  resources: Resources;
  resourceCaps: ResourceCaps;
  citizens: number;
  lastTickTime: number;
  isInitialized: boolean;

  // V0.2: Island system
  islands: Island[];
  currentIslandId: string;
  airships: Airship[];

  // Actions
  initializeGame: () => void;
  addBuilding: (type: BuildingType, position: Position) => boolean;
  removeBuilding: (id: string) => void;
  mergeBuildings: (sourceId: string, targetId: string) => boolean;
  updateResources: (delta: Partial<Resources>) => void;
  setResources: (resources: Resources) => void;
  addCitizens: (count: number) => void;
  processTick: () => void;
  processOfflineProgress: () => void;
  canAfford: (cost: Partial<Resources>) => boolean;
  spendResources: (cost: Partial<Resources>) => boolean;
  getBuilding: (id: string) => Building | undefined;
  getBuildingAt: (position: Position, islandId?: string) => Building | undefined;
  getBuildingsOnIsland: (islandId: string) => Building[];
  calculateResourceCaps: () => ResourceCaps;
  resetGame: () => void;

  // V0.2: Island actions
  switchIsland: (islandId: string) => void;
  unlockIsland: (islandId: string) => boolean;
  hasAirshipDock: () => boolean;
  getUnlockedIslands: () => Island[];

  // V0.2: Airship actions
  sendAirship: (targetIslandId: string, cargo: { resourceType: ResourceType; amount: number }[]) => boolean;
  processAirshipTick: () => void;
  getActiveAirships: () => Airship[];
}

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// Helper to get current resource amount
const getResourceAmount = (resources: Resources, type: ResourceType): number => {
  return resources[type] || 0;
};

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      // Initial state
      buildings: [],
      resources: { ...STARTING_RESOURCES },
      resourceCaps: { ...BASE_STORAGE },
      citizens: STARTING_CITIZENS,
      lastTickTime: Date.now(),
      isInitialized: false,

      // V0.2: Island system
      islands: [...DEFAULT_ISLANDS],
      currentIslandId: 'homestead',
      airships: [],

      // Initialize game (called on first launch)
      initializeGame: () => {
        const state = get();
        if (state.isInitialized) {
          // Process offline progress on app open
          get().processOfflineProgress();
          return;
        }

        // First time setup - place starting buildings on homestead
        const startingBuildings: Building[] = [
          {
            id: generateId(),
            type: 'wispCollector',
            level: 1,
            position: { x: 3, y: 3 },  // Center of 7x7 grid
            isProducing: true,
            lastProductionTime: Date.now(),
            islandId: 'homestead',
          },
        ];

        set({
          buildings: startingBuildings,
          resources: { ...STARTING_RESOURCES },
          resourceCaps: { ...BASE_STORAGE },
          citizens: STARTING_CITIZENS,
          lastTickTime: Date.now(),
          isInitialized: true,
          islands: [...DEFAULT_ISLANDS],
          currentIslandId: 'homestead',
          airships: [],
        });
      },

      // Add a new building on current island
      addBuilding: (type: BuildingType, position: Position) => {
        const state = get();
        const currentIsland = state.islands.find(i => i.id === state.currentIslandId);
        const gridSize = currentIsland?.gridSize || ISLAND_GRID_SIZES[state.currentIslandId] || 7;

        // Check if position is valid (within grid)
        if (position.x < 0 || position.x >= gridSize || position.y < 0 || position.y >= gridSize) {
          return false;
        }

        // Check if position is occupied on current island
        const existing = state.getBuildingAt(position, state.currentIslandId);
        if (existing) {
          return false;
        }

        // Check if can afford
        const cost = BUILDINGS[type].baseCost;
        if (!state.canAfford(cost)) {
          return false;
        }

        // Spend resources
        state.spendResources(cost);

        // Create new building on current island
        const newBuilding: Building = {
          id: generateId(),
          type,
          level: 1,
          position,
          isProducing: true,
          lastProductionTime: Date.now(),
          islandId: state.currentIslandId,
        };

        const newBuildings = [...state.buildings, newBuilding];

        // Check if airship dock - unlock islands
        if (type === 'airshipDock') {
          const unlockedIslands = [...state.islands];
          // Unlock the first unlockable island that isn't already unlocked
          const islandToUnlock = UNLOCKABLE_ISLANDS.find(
            ui => !unlockedIslands.some(i => i.id === ui.id)
          );
          if (islandToUnlock) {
            unlockedIslands.push({ ...islandToUnlock, unlockedAt: Date.now() });
          }
          set({
            buildings: newBuildings,
            islands: unlockedIslands,
            resourceCaps: get().calculateResourceCaps(),
          });
        } else {
          set({
            buildings: newBuildings,
            resourceCaps: get().calculateResourceCaps(),
          });
        }

        return true;
      },

      // Remove a building
      removeBuilding: (id: string) => {
        const state = get();
        set({
          buildings: state.buildings.filter(b => b.id !== id),
          resourceCaps: get().calculateResourceCaps(),
        });
      },

      // Merge two buildings of same type and level (on same island)
      mergeBuildings: (sourceId: string, targetId: string) => {
        const state = get();
        const source = state.getBuilding(sourceId);
        const target = state.getBuilding(targetId);

        // Validate merge
        if (!source || !target) return false;
        if (source.type !== target.type) return false;
        if (source.level !== target.level) return false;
        if (source.level >= MAX_BUILDING_LEVEL) return false;
        if (source.islandId !== target.islandId) return false;  // Must be on same island

        // Perform merge - upgrade target, remove source
        const upgradedBuildings = state.buildings
          .filter(b => b.id !== sourceId)
          .map(b => {
            if (b.id === targetId) {
              return { ...b, level: b.level + 1 };
            }
            return b;
          });

        set({
          buildings: upgradedBuildings,
          resourceCaps: get().calculateResourceCaps(),
        });

        return true;
      },

      // Update resources (add/subtract) - V0.2 with all resources
      updateResources: (delta: Partial<Resources>) => {
        const state = get();
        const caps = state.resourceCaps;

        set({
          resources: {
            cloudWisps: Math.min(
              caps.cloudWisps,
              Math.max(0, state.resources.cloudWisps + (delta.cloudWisps || 0))
            ),
            freshWater: Math.min(
              caps.freshWater,
              Math.max(0, state.resources.freshWater + (delta.freshWater || 0))
            ),
            skyOre: Math.min(
              caps.skyOre,
              Math.max(0, state.resources.skyOre + (delta.skyOre || 0))
            ),
            metalIngots: Math.min(
              caps.metalIngots,
              Math.max(0, state.resources.metalIngots + (delta.metalIngots || 0))
            ),
            cloudCotton: Math.min(
              caps.cloudCotton,
              Math.max(0, state.resources.cloudCotton + (delta.cloudCotton || 0))
            ),
            cloth: Math.min(
              caps.cloth,
              Math.max(0, state.resources.cloth + (delta.cloth || 0))
            ),
          },
        });
      },

      // Set resources directly
      setResources: (resources: Resources) => {
        const caps = get().resourceCaps;
        set({
          resources: {
            cloudWisps: Math.min(caps.cloudWisps, Math.max(0, resources.cloudWisps)),
            freshWater: Math.min(caps.freshWater, Math.max(0, resources.freshWater)),
            skyOre: Math.min(caps.skyOre, Math.max(0, resources.skyOre)),
            metalIngots: Math.min(caps.metalIngots, Math.max(0, resources.metalIngots)),
            cloudCotton: Math.min(caps.cloudCotton, Math.max(0, resources.cloudCotton)),
            cloth: Math.min(caps.cloth, Math.max(0, resources.cloth)),
          },
        });
      },

      // Add citizens
      addCitizens: (count: number) => {
        set(state => ({
          citizens: Math.max(0, state.citizens + count),
        }));
      },

      // Process a single game tick - V0.2 with new buildings
      processTick: () => {
        const state = get();
        let resourceDelta: Partial<Resources> = {};
        let citizenDelta = 0;

        // Process each building (across all islands)
        state.buildings.forEach(building => {
          if (!building.isProducing) return;

          const multiplier = LEVEL_MULTIPLIERS[building.level] || 1;
          const def = BUILDINGS[building.type];

          switch (building.type) {
            case 'wispCollector':
              // Produces wisps passively
              resourceDelta.cloudWisps = (resourceDelta.cloudWisps || 0) + def.baseProduction * multiplier;
              break;

            case 'condenser':
              // Converts wisps to water
              if (def.inputAmount && def.outputAmount) {
                const inputNeeded = def.inputAmount;
                const currentWisps = state.resources.cloudWisps + (resourceDelta.cloudWisps || 0);
                if (currentWisps >= inputNeeded) {
                  resourceDelta.cloudWisps = (resourceDelta.cloudWisps || 0) - inputNeeded;
                  resourceDelta.freshWater = (resourceDelta.freshWater || 0) + def.outputAmount * multiplier;
                }
              }
              break;

            case 'dwelling':
              // Consumes water, produces citizens
              if (def.inputAmount) {
                const currentWater = state.resources.freshWater + (resourceDelta.freshWater || 0);
                if (currentWater >= def.inputAmount) {
                  resourceDelta.freshWater = (resourceDelta.freshWater || 0) - def.inputAmount;
                  citizenDelta += def.baseProduction * multiplier;
                }
              }
              break;

            case 'storage':
              // Storage buildings don't produce, they increase caps
              break;

            case 'workshop':
              // Placeholder
              break;

            // V0.2 new buildings
            case 'oreCollector':
              // Produces sky ore passively
              resourceDelta.skyOre = (resourceDelta.skyOre || 0) + def.baseProduction * multiplier;
              break;

            case 'smelter':
              // Converts sky ore to metal ingots
              if (def.inputAmount && def.outputAmount) {
                const inputNeeded = def.inputAmount;
                const currentOre = state.resources.skyOre + (resourceDelta.skyOre || 0);
                if (currentOre >= inputNeeded) {
                  resourceDelta.skyOre = (resourceDelta.skyOre || 0) - inputNeeded;
                  resourceDelta.metalIngots = (resourceDelta.metalIngots || 0) + def.outputAmount * multiplier;
                }
              }
              break;

            case 'cottonField':
              // Produces cloud cotton passively
              resourceDelta.cloudCotton = (resourceDelta.cloudCotton || 0) + def.baseProduction * multiplier;
              break;

            case 'loom':
              // Converts cloud cotton to cloth
              if (def.inputAmount && def.outputAmount) {
                const inputNeeded = def.inputAmount;
                const currentCotton = state.resources.cloudCotton + (resourceDelta.cloudCotton || 0);
                if (currentCotton >= inputNeeded) {
                  resourceDelta.cloudCotton = (resourceDelta.cloudCotton || 0) - inputNeeded;
                  resourceDelta.cloth = (resourceDelta.cloth || 0) + def.outputAmount * multiplier;
                }
              }
              break;

            case 'airshipDock':
              // Enables transport, no production
              break;
          }
        });

        // Apply changes
        if (Object.keys(resourceDelta).length > 0) {
          state.updateResources(resourceDelta);
        }
        if (citizenDelta > 0) {
          state.addCitizens(citizenDelta);
        }

        // Process airship arrivals
        state.processAirshipTick();

        set({ lastTickTime: Date.now() });
      },

      // Process offline progress
      processOfflineProgress: () => {
        const state = get();
        const now = Date.now();
        const elapsed = Math.min(now - state.lastTickTime, MAX_OFFLINE_MS);
        const ticksToProcess = Math.floor(elapsed / 1000);

        if (ticksToProcess <= 0) return;

        // Process airships that arrived during offline
        const completedAirships = state.airships.filter(a => a.arrivalTime <= now);
        completedAirships.forEach(airship => {
          // Add cargo to resources
          const cargoResources: Partial<Resources> = {};
          airship.cargo.forEach(item => {
            cargoResources[item.resourceType as keyof Resources] =
              (cargoResources[item.resourceType as keyof Resources] || 0) + item.amount;
          });
          state.updateResources(cargoResources);
        });

        // Remove completed airships
        const remainingAirships = state.airships.filter(a => a.arrivalTime > now);
        set({ airships: remainingAirships });

        // Simulate ticks (simplified for performance)
        for (let i = 0; i < Math.min(ticksToProcess, 10000); i++) {
          state.processTick();
        }

        set({ lastTickTime: now });
      },

      // Check if can afford a cost - V0.2 with all resources
      canAfford: (cost: Partial<Resources>) => {
        const resources = get().resources;
        for (const [resource, amount] of Object.entries(cost)) {
          if (amount && resources[resource as keyof Resources] < amount) {
            return false;
          }
        }
        return true;
      },

      // Spend resources - V0.2 with all resources
      spendResources: (cost: Partial<Resources>) => {
        const state = get();
        if (!state.canAfford(cost)) return false;

        const delta: Partial<Resources> = {};
        for (const [resource, amount] of Object.entries(cost)) {
          if (amount) {
            delta[resource as keyof Resources] = -amount;
          }
        }
        state.updateResources(delta);
        return true;
      },

      // Get building by ID
      getBuilding: (id: string) => {
        return get().buildings.find(b => b.id === id);
      },

      // Get building at position (on specific island or current)
      getBuildingAt: (position: Position, islandId?: string) => {
        const state = get();
        const targetIslandId = islandId || state.currentIslandId;
        return state.buildings.find(
          b => b.position.x === position.x &&
               b.position.y === position.y &&
               b.islandId === targetIslandId
        );
      },

      // Get all buildings on a specific island
      getBuildingsOnIsland: (islandId: string) => {
        return get().buildings.filter(b => b.islandId === islandId);
      },

      // Calculate resource caps based on storage buildings - V0.2 expanded
      calculateResourceCaps: () => {
        const buildings = get().buildings;
        let extraStorage = 0;

        buildings.forEach(building => {
          if (building.type === 'storage') {
            const multiplier = LEVEL_MULTIPLIERS[building.level] || 1;
            extraStorage += STORAGE_CAPACITY_PER_LEVEL * multiplier;
          }
        });

        return {
          cloudWisps: BASE_STORAGE.cloudWisps + extraStorage,
          freshWater: BASE_STORAGE.freshWater + extraStorage,
          skyOre: BASE_STORAGE.skyOre + extraStorage,
          metalIngots: BASE_STORAGE.metalIngots + extraStorage,
          cloudCotton: BASE_STORAGE.cloudCotton + extraStorage,
          cloth: BASE_STORAGE.cloth + extraStorage,
        };
      },

      // Reset game to initial state
      resetGame: () => {
        set({
          buildings: [],
          resources: { ...STARTING_RESOURCES },
          resourceCaps: { ...BASE_STORAGE },
          citizens: STARTING_CITIZENS,
          lastTickTime: Date.now(),
          isInitialized: false,
          islands: [...DEFAULT_ISLANDS],
          currentIslandId: 'homestead',
          airships: [],
        });
      },

      // V0.2: Switch to a different island
      switchIsland: (islandId: string) => {
        const state = get();
        const island = state.islands.find(i => i.id === islandId);
        if (island) {
          set({ currentIslandId: islandId });
        }
      },

      // V0.2: Unlock a new island
      unlockIsland: (islandId: string) => {
        const state = get();

        // Check if already unlocked
        if (state.islands.some(i => i.id === islandId)) {
          return false;
        }

        // Find island in unlockable list
        const islandToUnlock = UNLOCKABLE_ISLANDS.find(i => i.id === islandId);
        if (!islandToUnlock) {
          return false;
        }

        // Check if has airship dock
        if (!state.hasAirshipDock()) {
          return false;
        }

        set({
          islands: [...state.islands, { ...islandToUnlock, unlockedAt: Date.now() }],
        });
        return true;
      },

      // V0.2: Check if player has an airship dock
      hasAirshipDock: () => {
        return get().buildings.some(b => b.type === 'airshipDock');
      },

      // V0.2: Get list of unlocked islands
      getUnlockedIslands: () => {
        return get().islands;
      },

      // V0.2: Send airship with cargo to another island
      sendAirship: (targetIslandId: string, cargo: { resourceType: ResourceType; amount: number }[]) => {
        const state = get();

        // Validate target island exists
        if (!state.islands.some(i => i.id === targetIslandId)) {
          return false;
        }

        // Can't send to current island
        if (targetIslandId === state.currentIslandId) {
          return false;
        }

        // Check if has airship dock
        if (!state.hasAirshipDock()) {
          return false;
        }

        // Validate cargo amounts
        let totalCargo = 0;
        for (const item of cargo) {
          if (item.amount <= 0) continue;
          totalCargo += item.amount;
          if (state.resources[item.resourceType] < item.amount) {
            return false;
          }
        }

        // Check cargo capacity
        if (totalCargo > AIRSHIP_CARGO_CAPACITY || totalCargo === 0) {
          return false;
        }

        // Deduct resources
        const delta: Partial<Resources> = {};
        cargo.forEach(item => {
          if (item.amount > 0) {
            delta[item.resourceType] = -(item.amount);
          }
        });
        state.updateResources(delta);

        // Create airship
        const now = Date.now();
        const airship: Airship = {
          id: generateId(),
          sourceIslandId: state.currentIslandId,
          targetIslandId,
          cargo: cargo.filter(c => c.amount > 0).map(c => ({
            resourceType: c.resourceType,
            amount: c.amount,
          })),
          departureTime: now,
          arrivalTime: now + AIRSHIP_TRAVEL_TIME_MS,
          travelDurationMs: AIRSHIP_TRAVEL_TIME_MS,
        };

        set({
          airships: [...state.airships, airship],
        });

        return true;
      },

      // V0.2: Process airship arrivals
      processAirshipTick: () => {
        const state = get();
        const now = Date.now();

        // Find completed airships
        const completedAirships = state.airships.filter(a => a.arrivalTime <= now);

        if (completedAirships.length === 0) return;

        // Add cargo to resources (resources are global, not per-island)
        completedAirships.forEach(airship => {
          const cargoResources: Partial<Resources> = {};
          airship.cargo.forEach(item => {
            cargoResources[item.resourceType as keyof Resources] =
              (cargoResources[item.resourceType as keyof Resources] || 0) + item.amount;
          });
          // Note: cargo arrives at destination, but since resources are global in V0.2,
          // we just add them back to the pool
          state.updateResources(cargoResources);
        });

        // Remove completed airships
        const remainingAirships = state.airships.filter(a => a.arrivalTime > now);
        set({ airships: remainingAirships });
      },

      // V0.2: Get active airships
      getActiveAirships: () => {
        return get().airships;
      },
    }),
    {
      name: 'skybound-game-storage-v2',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        buildings: state.buildings,
        resources: state.resources,
        resourceCaps: state.resourceCaps,
        citizens: state.citizens,
        lastTickTime: state.lastTickTime,
        isInitialized: state.isInitialized,
        islands: state.islands,
        currentIslandId: state.currentIslandId,
        airships: state.airships,
      }),
      // Migration from V0.1 to V0.2
      migrate: (persistedState: any, version: number) => {
        if (version === 0) {
          // Add missing V0.2 fields
          return {
            ...persistedState,
            resources: {
              cloudWisps: persistedState.resources?.cloudWisps || 50,
              freshWater: persistedState.resources?.freshWater || 10,
              skyOre: 0,
              metalIngots: 0,
              cloudCotton: 0,
              cloth: 0,
            },
            resourceCaps: {
              cloudWisps: persistedState.resourceCaps?.cloudWisps || 100,
              freshWater: persistedState.resourceCaps?.freshWater || 50,
              skyOre: 100,
              metalIngots: 50,
              cloudCotton: 100,
              cloth: 50,
            },
            buildings: (persistedState.buildings || []).map((b: any) => ({
              ...b,
              islandId: b.islandId || 'homestead',
            })),
            islands: persistedState.islands || [...DEFAULT_ISLANDS],
            currentIslandId: persistedState.currentIslandId || 'homestead',
            airships: persistedState.airships || [],
          };
        }
        return persistedState;
      },
      version: 1,
    }
  )
);
