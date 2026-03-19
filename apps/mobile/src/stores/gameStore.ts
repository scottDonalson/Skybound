import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Building,
  BuildingType,
  Resources,
  ResourceCaps,
  Position,
  LEVEL_MULTIPLIERS,
  GRID_SIZE,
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
} from '../config/constants';

interface GameStore {
  // State
  buildings: Building[];
  resources: Resources;
  resourceCaps: ResourceCaps;
  citizens: number;
  lastTickTime: number;
  isInitialized: boolean;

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
  getBuildingAt: (position: Position) => Building | undefined;
  calculateResourceCaps: () => ResourceCaps;
  resetGame: () => void;
}

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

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

      // Initialize game (called on first launch)
      initializeGame: () => {
        const state = get();
        if (state.isInitialized) {
          // Process offline progress on app open
          get().processOfflineProgress();
          return;
        }

        // First time setup - place starting buildings
        const startingBuildings: Building[] = [
          {
            id: generateId(),
            type: 'wispCollector',
            level: 1,
            position: { x: 3, y: 3 },  // Center of 7x7 grid
            isProducing: true,
            lastProductionTime: Date.now(),
          },
        ];

        set({
          buildings: startingBuildings,
          resources: { ...STARTING_RESOURCES },
          resourceCaps: { ...BASE_STORAGE },
          citizens: STARTING_CITIZENS,
          lastTickTime: Date.now(),
          isInitialized: true,
        });
      },

      // Add a new building
      addBuilding: (type: BuildingType, position: Position) => {
        const state = get();

        // Check if position is valid (within grid)
        if (position.x < 0 || position.x >= GRID_SIZE || position.y < 0 || position.y >= GRID_SIZE) {
          return false;
        }

        // Check if position is occupied
        const existing = state.getBuildingAt(position);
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

        // Create new building
        const newBuilding: Building = {
          id: generateId(),
          type,
          level: 1,
          position,
          isProducing: true,
          lastProductionTime: Date.now(),
        };

        set({
          buildings: [...state.buildings, newBuilding],
          resourceCaps: get().calculateResourceCaps(),
        });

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

      // Merge two buildings of same type and level
      mergeBuildings: (sourceId: string, targetId: string) => {
        const state = get();
        const source = state.getBuilding(sourceId);
        const target = state.getBuilding(targetId);

        // Validate merge
        if (!source || !target) return false;
        if (source.type !== target.type) return false;
        if (source.level !== target.level) return false;
        if (source.level >= MAX_BUILDING_LEVEL) return false;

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

      // Update resources (add/subtract)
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
          },
        });
      },

      // Add citizens
      addCitizens: (count: number) => {
        set(state => ({
          citizens: Math.max(0, state.citizens + count),
        }));
      },

      // Process a single game tick
      processTick: () => {
        const state = get();
        let resourceDelta: Partial<Resources> = {};
        let citizenDelta = 0;

        // Process each building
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
                if (state.resources.cloudWisps >= inputNeeded) {
                  resourceDelta.cloudWisps = (resourceDelta.cloudWisps || 0) - inputNeeded;
                  resourceDelta.freshWater = (resourceDelta.freshWater || 0) + def.outputAmount * multiplier;
                }
              }
              break;

            case 'dwelling':
              // Consumes water, produces citizens
              if (def.inputAmount) {
                if (state.resources.freshWater >= def.inputAmount) {
                  resourceDelta.freshWater = (resourceDelta.freshWater || 0) - def.inputAmount;
                  citizenDelta += def.baseProduction * multiplier;
                }
              }
              break;

            case 'storage':
              // Storage buildings don't produce, they increase caps (handled elsewhere)
              break;

            case 'workshop':
              // Placeholder for V0.1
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

        set({ lastTickTime: Date.now() });
      },

      // Process offline progress
      processOfflineProgress: () => {
        const state = get();
        const now = Date.now();
        const elapsed = Math.min(now - state.lastTickTime, MAX_OFFLINE_MS);
        const ticksToProcess = Math.floor(elapsed / 1000);

        if (ticksToProcess <= 0) return;

        // Simulate ticks (simplified for performance)
        for (let i = 0; i < ticksToProcess; i++) {
          state.processTick();
        }

        set({ lastTickTime: now });
      },

      // Check if can afford a cost
      canAfford: (cost: Partial<Resources>) => {
        const resources = get().resources;
        if (cost.cloudWisps && resources.cloudWisps < cost.cloudWisps) return false;
        if (cost.freshWater && resources.freshWater < cost.freshWater) return false;
        return true;
      },

      // Spend resources
      spendResources: (cost: Partial<Resources>) => {
        const state = get();
        if (!state.canAfford(cost)) return false;

        state.updateResources({
          cloudWisps: -(cost.cloudWisps || 0),
          freshWater: -(cost.freshWater || 0),
        });
        return true;
      },

      // Get building by ID
      getBuilding: (id: string) => {
        return get().buildings.find(b => b.id === id);
      },

      // Get building at position
      getBuildingAt: (position: Position) => {
        return get().buildings.find(
          b => b.position.x === position.x && b.position.y === position.y
        );
      },

      // Calculate resource caps based on storage buildings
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
        });
      },
    }),
    {
      name: 'skybound-game-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        buildings: state.buildings,
        resources: state.resources,
        resourceCaps: state.resourceCaps,
        citizens: state.citizens,
        lastTickTime: state.lastTickTime,
        isInitialized: state.isInitialized,
      }),
    }
  )
);
