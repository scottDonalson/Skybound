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
  PrestigeState,
  PrestigeUpgradeId,
  PRESTIGE_UPGRADES,
  DEFAULT_PRESTIGE_STATE,
  calculateEssenceGain,
  getUpgradeCost,
  getUpgradeBonus,
  MIN_CITIZENS_TO_PRESTIGE,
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

  // V0.3: Prestige system
  prestige: PrestigeState;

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

  // V0.3: Prestige actions
  canPrestige: () => boolean;
  getEssenceOnPrestige: () => number;
  performPrestige: () => boolean;
  buyPrestigeUpgrade: (upgradeId: PrestigeUpgradeId) => boolean;
  getUpgradeLevel: (upgradeId: PrestigeUpgradeId) => number;
  getProductionMultiplier: () => number;
  getCitizenMultiplier: () => number;
  getStorageMultiplier: () => number;
  getStartingBonus: () => { wisps: number; water: number };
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

      // V0.2: Island system
      islands: [...DEFAULT_ISLANDS],
      currentIslandId: 'homestead',
      airships: [],

      // V0.3: Prestige system
      prestige: { ...DEFAULT_PRESTIGE_STATE },

      // Initialize game (called on first launch)
      initializeGame: () => {
        const state = get();
        if (state.isInitialized) {
          get().processOfflineProgress();
          return;
        }

        // Get starting bonus from prestige
        const startingBonus = state.getStartingBonus();

        // First time setup
        const startingBuildings: Building[] = [
          {
            id: generateId(),
            type: 'wispCollector',
            level: 1,
            position: { x: 3, y: 3 },
            isProducing: true,
            lastProductionTime: Date.now(),
            islandId: 'homestead',
          },
        ];

        set({
          buildings: startingBuildings,
          resources: {
            cloudWisps: STARTING_RESOURCES.cloudWisps + startingBonus.wisps,
            freshWater: STARTING_RESOURCES.freshWater + startingBonus.water,
            skyOre: 0,
            metalIngots: 0,
            cloudCotton: 0,
            cloth: 0,
          },
          resourceCaps: get().calculateResourceCaps(),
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

        if (position.x < 0 || position.x >= gridSize || position.y < 0 || position.y >= gridSize) {
          return false;
        }

        const existing = state.getBuildingAt(position, state.currentIslandId);
        if (existing) {
          return false;
        }

        const cost = BUILDINGS[type].baseCost;
        if (!state.canAfford(cost)) {
          return false;
        }

        state.spendResources(cost);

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

        if (type === 'airshipDock') {
          const unlockedIslands = [...state.islands];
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

      removeBuilding: (id: string) => {
        const state = get();
        set({
          buildings: state.buildings.filter(b => b.id !== id),
          resourceCaps: get().calculateResourceCaps(),
        });
      },

      mergeBuildings: (sourceId: string, targetId: string) => {
        const state = get();
        const source = state.getBuilding(sourceId);
        const target = state.getBuilding(targetId);

        if (!source || !target) return false;
        if (source.type !== target.type) return false;
        if (source.level !== target.level) return false;
        if (source.level >= MAX_BUILDING_LEVEL) return false;
        if (source.islandId !== target.islandId) return false;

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

      updateResources: (delta: Partial<Resources>) => {
        const state = get();
        const caps = state.resourceCaps;

        set({
          resources: {
            cloudWisps: Math.min(caps.cloudWisps, Math.max(0, state.resources.cloudWisps + (delta.cloudWisps || 0))),
            freshWater: Math.min(caps.freshWater, Math.max(0, state.resources.freshWater + (delta.freshWater || 0))),
            skyOre: Math.min(caps.skyOre, Math.max(0, state.resources.skyOre + (delta.skyOre || 0))),
            metalIngots: Math.min(caps.metalIngots, Math.max(0, state.resources.metalIngots + (delta.metalIngots || 0))),
            cloudCotton: Math.min(caps.cloudCotton, Math.max(0, state.resources.cloudCotton + (delta.cloudCotton || 0))),
            cloth: Math.min(caps.cloth, Math.max(0, state.resources.cloth + (delta.cloth || 0))),
          },
        });
      },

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

      addCitizens: (count: number) => {
        set(state => ({
          citizens: Math.max(0, state.citizens + count),
        }));
      },

      // Process a single game tick - V0.3 with prestige bonuses
      processTick: () => {
        const state = get();
        let resourceDelta: Partial<Resources> = {};
        let citizenDelta = 0;

        // Get prestige multipliers
        const productionMult = state.getProductionMultiplier();
        const citizenMult = state.getCitizenMultiplier();

        state.buildings.forEach(building => {
          if (!building.isProducing) return;

          const levelMult = LEVEL_MULTIPLIERS[building.level] || 1;
          const totalMult = levelMult * productionMult;
          const def = BUILDINGS[building.type];

          switch (building.type) {
            case 'wispCollector':
              resourceDelta.cloudWisps = (resourceDelta.cloudWisps || 0) + def.baseProduction * totalMult;
              break;

            case 'condenser':
              if (def.inputAmount && def.outputAmount) {
                const inputNeeded = def.inputAmount;
                const currentWisps = state.resources.cloudWisps + (resourceDelta.cloudWisps || 0);
                if (currentWisps >= inputNeeded) {
                  resourceDelta.cloudWisps = (resourceDelta.cloudWisps || 0) - inputNeeded;
                  resourceDelta.freshWater = (resourceDelta.freshWater || 0) + def.outputAmount * totalMult;
                }
              }
              break;

            case 'dwelling':
              if (def.inputAmount) {
                const currentWater = state.resources.freshWater + (resourceDelta.freshWater || 0);
                if (currentWater >= def.inputAmount) {
                  resourceDelta.freshWater = (resourceDelta.freshWater || 0) - def.inputAmount;
                  citizenDelta += def.baseProduction * levelMult * citizenMult;
                }
              }
              break;

            case 'storage':
            case 'workshop':
              break;

            case 'oreCollector':
              resourceDelta.skyOre = (resourceDelta.skyOre || 0) + def.baseProduction * totalMult;
              break;

            case 'smelter':
              if (def.inputAmount && def.outputAmount) {
                const inputNeeded = def.inputAmount;
                const currentOre = state.resources.skyOre + (resourceDelta.skyOre || 0);
                if (currentOre >= inputNeeded) {
                  resourceDelta.skyOre = (resourceDelta.skyOre || 0) - inputNeeded;
                  resourceDelta.metalIngots = (resourceDelta.metalIngots || 0) + def.outputAmount * totalMult;
                }
              }
              break;

            case 'cottonField':
              resourceDelta.cloudCotton = (resourceDelta.cloudCotton || 0) + def.baseProduction * totalMult;
              break;

            case 'loom':
              if (def.inputAmount && def.outputAmount) {
                const inputNeeded = def.inputAmount;
                const currentCotton = state.resources.cloudCotton + (resourceDelta.cloudCotton || 0);
                if (currentCotton >= inputNeeded) {
                  resourceDelta.cloudCotton = (resourceDelta.cloudCotton || 0) - inputNeeded;
                  resourceDelta.cloth = (resourceDelta.cloth || 0) + def.outputAmount * totalMult;
                }
              }
              break;

            case 'airshipDock':
              break;
          }
        });

        if (Object.keys(resourceDelta).length > 0) {
          state.updateResources(resourceDelta);
        }
        if (citizenDelta > 0) {
          state.addCitizens(citizenDelta);
        }

        state.processAirshipTick();
        set({ lastTickTime: Date.now() });
      },

      processOfflineProgress: () => {
        const state = get();
        const now = Date.now();
        const elapsed = Math.min(now - state.lastTickTime, MAX_OFFLINE_MS);
        const ticksToProcess = Math.floor(elapsed / 1000);

        if (ticksToProcess <= 0) return;

        const completedAirships = state.airships.filter(a => a.arrivalTime <= now);
        completedAirships.forEach(airship => {
          const cargoResources: Partial<Resources> = {};
          airship.cargo.forEach(item => {
            cargoResources[item.resourceType as keyof Resources] =
              (cargoResources[item.resourceType as keyof Resources] || 0) + item.amount;
          });
          state.updateResources(cargoResources);
        });

        const remainingAirships = state.airships.filter(a => a.arrivalTime > now);
        set({ airships: remainingAirships });

        for (let i = 0; i < Math.min(ticksToProcess, 10000); i++) {
          state.processTick();
        }

        set({ lastTickTime: now });
      },

      canAfford: (cost: Partial<Resources>) => {
        const resources = get().resources;
        for (const [resource, amount] of Object.entries(cost)) {
          if (amount && resources[resource as keyof Resources] < amount) {
            return false;
          }
        }
        return true;
      },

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

      getBuilding: (id: string) => {
        return get().buildings.find(b => b.id === id);
      },

      getBuildingAt: (position: Position, islandId?: string) => {
        const state = get();
        const targetIslandId = islandId || state.currentIslandId;
        return state.buildings.find(
          b => b.position.x === position.x &&
               b.position.y === position.y &&
               b.islandId === targetIslandId
        );
      },

      getBuildingsOnIsland: (islandId: string) => {
        return get().buildings.filter(b => b.islandId === islandId);
      },

      // Calculate resource caps - V0.3 with prestige storage boost
      calculateResourceCaps: () => {
        const state = get();
        const storageMult = state.getStorageMultiplier();
        let extraStorage = 0;

        state.buildings.forEach(building => {
          if (building.type === 'storage') {
            const multiplier = LEVEL_MULTIPLIERS[building.level] || 1;
            extraStorage += STORAGE_CAPACITY_PER_LEVEL * multiplier;
          }
        });

        const baseCaps = {
          cloudWisps: BASE_STORAGE.cloudWisps + extraStorage,
          freshWater: BASE_STORAGE.freshWater + extraStorage,
          skyOre: BASE_STORAGE.skyOre + extraStorage,
          metalIngots: BASE_STORAGE.metalIngots + extraStorage,
          cloudCotton: BASE_STORAGE.cloudCotton + extraStorage,
          cloth: BASE_STORAGE.cloth + extraStorage,
        };

        return {
          cloudWisps: Math.floor(baseCaps.cloudWisps * storageMult),
          freshWater: Math.floor(baseCaps.freshWater * storageMult),
          skyOre: Math.floor(baseCaps.skyOre * storageMult),
          metalIngots: Math.floor(baseCaps.metalIngots * storageMult),
          cloudCotton: Math.floor(baseCaps.cloudCotton * storageMult),
          cloth: Math.floor(baseCaps.cloth * storageMult),
        };
      },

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
          prestige: { ...DEFAULT_PRESTIGE_STATE },
        });
      },

      // V0.2: Island actions
      switchIsland: (islandId: string) => {
        const state = get();
        const island = state.islands.find(i => i.id === islandId);
        if (island) {
          set({ currentIslandId: islandId });
        }
      },

      unlockIsland: (islandId: string) => {
        const state = get();
        if (state.islands.some(i => i.id === islandId)) return false;

        const islandToUnlock = UNLOCKABLE_ISLANDS.find(i => i.id === islandId);
        if (!islandToUnlock) return false;
        if (!state.hasAirshipDock()) return false;

        set({
          islands: [...state.islands, { ...islandToUnlock, unlockedAt: Date.now() }],
        });
        return true;
      },

      hasAirshipDock: () => {
        return get().buildings.some(b => b.type === 'airshipDock');
      },

      getUnlockedIslands: () => {
        return get().islands;
      },

      // V0.2: Airship actions
      sendAirship: (targetIslandId: string, cargo: { resourceType: ResourceType; amount: number }[]) => {
        const state = get();

        if (!state.islands.some(i => i.id === targetIslandId)) return false;
        if (targetIslandId === state.currentIslandId) return false;
        if (!state.hasAirshipDock()) return false;

        let totalCargo = 0;
        for (const item of cargo) {
          if (item.amount <= 0) continue;
          totalCargo += item.amount;
          if (state.resources[item.resourceType] < item.amount) return false;
        }

        if (totalCargo > AIRSHIP_CARGO_CAPACITY || totalCargo === 0) return false;

        const delta: Partial<Resources> = {};
        cargo.forEach(item => {
          if (item.amount > 0) {
            delta[item.resourceType] = -(item.amount);
          }
        });
        state.updateResources(delta);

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

        set({ airships: [...state.airships, airship] });
        return true;
      },

      processAirshipTick: () => {
        const state = get();
        const now = Date.now();
        const completedAirships = state.airships.filter(a => a.arrivalTime <= now);

        if (completedAirships.length === 0) return;

        completedAirships.forEach(airship => {
          const cargoResources: Partial<Resources> = {};
          airship.cargo.forEach(item => {
            cargoResources[item.resourceType as keyof Resources] =
              (cargoResources[item.resourceType as keyof Resources] || 0) + item.amount;
          });
          state.updateResources(cargoResources);
        });

        const remainingAirships = state.airships.filter(a => a.arrivalTime > now);
        set({ airships: remainingAirships });
      },

      getActiveAirships: () => {
        return get().airships;
      },

      // V0.3: Prestige actions
      canPrestige: () => {
        return get().citizens >= MIN_CITIZENS_TO_PRESTIGE;
      },

      getEssenceOnPrestige: () => {
        return calculateEssenceGain(get().citizens);
      },

      performPrestige: () => {
        const state = get();
        if (!state.canPrestige()) return false;

        const essenceGain = state.getEssenceOnPrestige();
        const startingBonus = state.getStartingBonus();

        // Update prestige state
        const newPrestige: PrestigeState = {
          ...state.prestige,
          skyEssence: state.prestige.skyEssence + essenceGain,
          totalEssenceEarned: state.prestige.totalEssenceEarned + essenceGain,
          prestigeCount: state.prestige.prestigeCount + 1,
        };

        // Reset game state but keep prestige
        set({
          buildings: [
            {
              id: generateId(),
              type: 'wispCollector',
              level: 1,
              position: { x: 3, y: 3 },
              isProducing: true,
              lastProductionTime: Date.now(),
              islandId: 'homestead',
            },
          ],
          resources: {
            cloudWisps: STARTING_RESOURCES.cloudWisps + startingBonus.wisps,
            freshWater: STARTING_RESOURCES.freshWater + startingBonus.water,
            skyOre: 0,
            metalIngots: 0,
            cloudCotton: 0,
            cloth: 0,
          },
          citizens: STARTING_CITIZENS,
          lastTickTime: Date.now(),
          islands: [...DEFAULT_ISLANDS],
          currentIslandId: 'homestead',
          airships: [],
          prestige: newPrestige,
        });

        // Recalculate caps after prestige
        set({ resourceCaps: get().calculateResourceCaps() });

        return true;
      },

      buyPrestigeUpgrade: (upgradeId: PrestigeUpgradeId) => {
        const state = get();
        const upgrade = PRESTIGE_UPGRADES[upgradeId];
        const currentLevel = state.prestige.upgrades[upgradeId];
        const cost = getUpgradeCost(upgrade, currentLevel);

        if (state.prestige.skyEssence < cost) return false;
        if (currentLevel >= upgrade.maxLevel) return false;

        set({
          prestige: {
            ...state.prestige,
            skyEssence: state.prestige.skyEssence - cost,
            upgrades: {
              ...state.prestige.upgrades,
              [upgradeId]: currentLevel + 1,
            },
          },
        });

        // Recalculate caps if storage boost was upgraded
        if (upgradeId === 'storageBoost') {
          set({ resourceCaps: get().calculateResourceCaps() });
        }

        return true;
      },

      getUpgradeLevel: (upgradeId: PrestigeUpgradeId) => {
        return get().prestige.upgrades[upgradeId] || 0;
      },

      getProductionMultiplier: () => {
        const level = get().prestige.upgrades.productionBoost || 0;
        return 1 + getUpgradeBonus('productionBoost', level);
      },

      getCitizenMultiplier: () => {
        const level = get().prestige.upgrades.citizenBoost || 0;
        return 1 + getUpgradeBonus('citizenBoost', level);
      },

      getStorageMultiplier: () => {
        const level = get().prestige.upgrades.storageBoost || 0;
        return 1 + getUpgradeBonus('storageBoost', level);
      },

      getStartingBonus: () => {
        const level = get().prestige.upgrades.startingResources || 0;
        const bonus = getUpgradeBonus('startingResources', level);
        return { wisps: bonus, water: bonus };
      },
    }),
    {
      name: 'skybound-game-storage-v3',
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
        prestige: state.prestige,
      }),
      migrate: (persistedState: any, version: number) => {
        // V0.1 -> V0.2 migration
        if (version === 0 || version === 1) {
          const migrated = {
            ...persistedState,
            resources: {
              cloudWisps: persistedState.resources?.cloudWisps || 50,
              freshWater: persistedState.resources?.freshWater || 10,
              skyOre: persistedState.resources?.skyOre || 0,
              metalIngots: persistedState.resources?.metalIngots || 0,
              cloudCotton: persistedState.resources?.cloudCotton || 0,
              cloth: persistedState.resources?.cloth || 0,
            },
            resourceCaps: {
              cloudWisps: persistedState.resourceCaps?.cloudWisps || 100,
              freshWater: persistedState.resourceCaps?.freshWater || 50,
              skyOre: persistedState.resourceCaps?.skyOre || 100,
              metalIngots: persistedState.resourceCaps?.metalIngots || 50,
              cloudCotton: persistedState.resourceCaps?.cloudCotton || 100,
              cloth: persistedState.resourceCaps?.cloth || 50,
            },
            buildings: (persistedState.buildings || []).map((b: any) => ({
              ...b,
              islandId: b.islandId || 'homestead',
            })),
            islands: persistedState.islands || [...DEFAULT_ISLANDS],
            currentIslandId: persistedState.currentIslandId || 'homestead',
            airships: persistedState.airships || [],
            // V0.3: Add prestige state
            prestige: persistedState.prestige || { ...DEFAULT_PRESTIGE_STATE },
          };
          return migrated;
        }
        return persistedState;
      },
      version: 2,
    }
  )
);
