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
  AchievementId,
  AchievementProgress,
  ACHIEVEMENTS,
  ACHIEVEMENT_TARGETS,
  WeatherType,
  WeatherState,
  GameEvent,
  EventType,
  ResearchId,
  ResearchState,
  DEFAULT_RESEARCH_STATE,
  QuestState,
  ActiveQuest,
  DEFAULT_QUEST_STATE,
  DAILY_QUEST_COUNT,
  WEEKLY_QUEST_COUNT,
} from '../types';
import {
  WEATHER_DEFINITIONS,
  RANDOM_EVENTS,
  EVENT_CHECK_CHANCE,
  pickNextWeather,
  getWeatherDuration,
} from '../config/weather';
import {
  RESEARCH_DEFINITIONS,
  canUnlockResearch,
  OBSERVATORY_BASE_PRODUCTION,
} from '../config/research';
import {
  DAILY_QUEST_POOL,
  WEEKLY_QUEST_POOL,
  getQuestDefinition,
  selectRandomQuests,
  shouldResetDaily,
  shouldResetWeekly,
} from '../config/quests';
import {
  TradingState,
  DEFAULT_TRADING_STATE,
  Merchant,
  MerchantDeal,
} from '../types/trading';
import {
  ExpeditionState,
  ExpeditionId,
  ActiveExpedition,
  ArtifactId,
  DEFAULT_EXPEDITION_STATE,
} from '../types/expeditions';
import {
  EXPEDITION_DEFINITIONS,
  ARTIFACTS,
  calculateRewards,
  calculateSuccessRate,
  calculateDuration,
} from '../config/expeditions';
import {
  generateMerchant,
  generateRateFluctuations,
  getExchangeRate,
  getFluctuatedRate,
  shouldSpawnMerchant,
  shouldUpdateRates,
} from '../config/trading';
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

// Stats tracking for achievements
interface GameStats {
  totalWispsCollected: number;
  totalWaterCollected: number;
  totalOreCollected: number;
  totalIngotsCollected: number;
  totalCottonCollected: number;
  totalClothCollected: number;
  totalBerriesCollected: number;
  totalBuildingsBuilt: number;
  totalMergesCompleted: number;
  maxBuildingLevel: number;
  totalAirshipDeliveries: number;
  // V0.5: Weather stats
  weatherTypesExperienced: WeatherType[];
  stormsExperienced: number;
  eventsExperienced: number;
  // V0.8: Trading stats
  totalTradesCompleted: number;
  totalResourcesTraded: number;
  merchantsVisited: number;
  // V0.9: Expedition stats
  totalExpeditionsSent: number;
  totalCitizensExplored: number;
  totalArtifactsFound: number;
  expeditionsSucceeded: number;
  expeditionsFailed: number;
  deepSkyDiveCompleted: boolean;
}

const DEFAULT_STATS: GameStats = {
  totalWispsCollected: 0,
  totalWaterCollected: 0,
  totalOreCollected: 0,
  totalIngotsCollected: 0,
  totalCottonCollected: 0,
  totalClothCollected: 0,
  totalBerriesCollected: 0,
  totalBuildingsBuilt: 0,
  totalMergesCompleted: 0,
  maxBuildingLevel: 1,
  totalAirshipDeliveries: 0,
  // V0.5: Weather stats
  weatherTypesExperienced: ['sunny'],
  stormsExperienced: 0,
  eventsExperienced: 0,
  // V0.8: Trading stats
  totalTradesCompleted: 0,
  totalResourcesTraded: 0,
  merchantsVisited: 0,
  // V0.9: Expedition stats
  totalExpeditionsSent: 0,
  totalCitizensExplored: 0,
  totalArtifactsFound: 0,
  expeditionsSucceeded: 0,
  expeditionsFailed: 0,
  deepSkyDiveCompleted: false,
};

// Default weather state
const DEFAULT_WEATHER_STATE: WeatherState = {
  current: 'sunny',
  startTime: Date.now(),
  endTime: Date.now() + 180000, // 3 minutes
  nextWeather: 'cloudy',
};

const DEFAULT_ACHIEVEMENTS: Record<AchievementId, AchievementProgress> = Object.keys(
  ACHIEVEMENTS
).reduce((acc, id) => {
  acc[id as AchievementId] = { notified: false };
  return acc;
}, {} as Record<AchievementId, AchievementProgress>);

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

  // V0.3: Achievement system
  stats: GameStats;
  achievements: Record<AchievementId, AchievementProgress>;

  // V0.5: Weather system
  weather: WeatherState;
  activeEvent: GameEvent | null;
  weatherChangeNotification: WeatherType | null;
  eventNotification: GameEvent | null;

  // V0.6: Research system
  research: ResearchState;

  // V0.7: Quest system
  quests: QuestState;

  // V0.8: Trading system
  trading: TradingState;
  merchantNotification: Merchant | null;

  // V0.9: Expedition system
  expeditions: ExpeditionState;
  expeditionNotification: ActiveExpedition | null;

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

  // V0.3: Achievement actions
  checkAchievements: () => void;
  unlockAchievement: (id: AchievementId) => void;
  markAchievementNotified: (id: AchievementId) => void;
  getUnlockedAchievements: () => AchievementId[];
  getUnnotifiedAchievements: () => AchievementId[];
  getAchievementProgress: (id: AchievementId) => { current: number; target: number } | null;

  // V0.5: Weather actions
  getWeatherMultiplier: (buildingType: BuildingType) => number;
  processWeatherTick: () => void;
  triggerRandomEvent: () => void;
  clearWeatherNotification: () => void;
  clearEventNotification: () => void;

  // V0.6: Research actions
  unlockResearch: (researchId: ResearchId) => boolean;
  canAffordResearch: (researchId: ResearchId) => boolean;
  getResearchBonus: (effectType: string, target?: string) => number;
  hasResearch: (researchId: ResearchId) => boolean;
  getAvailableResearch: () => ResearchId[];

  // V0.7: Quest actions
  initializeQuests: () => void;
  updateQuestProgress: (objectiveType: string, amount: number, target?: string) => void;
  claimQuestReward: (questId: string, questType: 'daily' | 'weekly') => boolean;
  getActiveQuests: () => { daily: ActiveQuest[]; weekly: ActiveQuest[] };

  // V0.8: Trading actions
  hasTradingPost: () => boolean;
  executeTrade: (from: ResourceType, to: ResourceType, amount: number) => boolean;
  executeMerchantDeal: (dealId: string) => boolean;
  processTradingTick: () => void;
  getCurrentMerchant: () => Merchant | null;
  clearMerchantNotification: () => void;
  getFluctuatedRates: () => Record<string, number>;

  // V0.9: Expedition actions
  startExpedition: (expeditionId: ExpeditionId, citizenCount: number) => boolean;
  processExpeditionTick: () => void;
  claimExpeditionReward: (expeditionInstanceId: string) => boolean;
  getAvailableExpeditions: () => ExpeditionId[];
  getActiveExpeditions: () => ActiveExpedition[];
  clearExpeditionNotification: () => void;
  getArtifactBonus: (effectType: string) => number;
}

// Persistence can be paused so a long offline replay writes the save once, not once per tick
const jsonStorage = createJSONStorage<any>(() => AsyncStorage)!;
let persistPaused = false;
const pausableStorage: typeof jsonStorage = {
  getItem: name => jsonStorage.getItem(name),
  setItem: (name, value) => {
    if (persistPaused) return;
    return jsonStorage.setItem(name, value);
  },
  removeItem: name => jsonStorage.removeItem(name),
};

// True while processOfflineProgress replays ticks. Clock-driven systems (weather,
// airships, expeditions, trading) and achievement checks are skipped per tick and
// run once after the replay instead.
let replayingOffline = false;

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

      // V0.3: Achievement system
      stats: { ...DEFAULT_STATS },
      achievements: { ...DEFAULT_ACHIEVEMENTS },

      // V0.5: Weather system
      weather: { ...DEFAULT_WEATHER_STATE },
      activeEvent: null,
      weatherChangeNotification: null,
      eventNotification: null,

      // V0.6: Research system
      research: { ...DEFAULT_RESEARCH_STATE },

      // V0.7: Quest system
      quests: { ...DEFAULT_QUEST_STATE },

      // V0.8: Trading system
      trading: { ...DEFAULT_TRADING_STATE },
      merchantNotification: null,

      // V0.9: Expedition system
      expeditions: { ...DEFAULT_EXPEDITION_STATE },
      expeditionNotification: null,

      // Initialize game (called on first launch)
      initializeGame: () => {
        const state = get();
        if (state.isInitialized) {
          // Check for quest resets on return
          get().initializeQuests();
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
            skyBerries: 0,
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

        // Track stats
        const newStats = {
          ...state.stats,
          totalBuildingsBuilt: state.stats.totalBuildingsBuilt + 1,
        };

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
            stats: newStats,
          });
        } else {
          set({
            buildings: newBuildings,
            resourceCaps: get().calculateResourceCaps(),
            stats: newStats,
          });
        }

        // Check achievements after building
        get().checkAchievements();

        // V0.7: Update quest progress for building
        get().updateQuestProgress('buildBuildings', 1);
        get().updateQuestProgress('buildSpecific', 1, type);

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

        const newLevel = target.level + 1;
        const upgradedBuildings = state.buildings
          .filter(b => b.id !== sourceId)
          .map(b => {
            if (b.id === targetId) {
              return { ...b, level: newLevel };
            }
            return b;
          });

        // Track stats
        const newStats = {
          ...state.stats,
          totalMergesCompleted: state.stats.totalMergesCompleted + 1,
          maxBuildingLevel: Math.max(state.stats.maxBuildingLevel, newLevel),
        };

        set({
          buildings: upgradedBuildings,
          resourceCaps: get().calculateResourceCaps(),
          stats: newStats,
        });

        // Check achievements after merge
        get().checkAchievements();

        // V0.7: Update quest progress for merging
        get().updateQuestProgress('mergeBuildings', 1);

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
            skyBerries: Math.min(caps.skyBerries, Math.max(0, state.resources.skyBerries + (delta.skyBerries || 0))),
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
            skyBerries: Math.min(caps.skyBerries, Math.max(0, resources.skyBerries)),
          },
        });
      },

      addCitizens: (count: number) => {
        set(state => ({
          citizens: Math.max(0, state.citizens + count),
        }));
      },

      // Process a single game tick - V0.5 with weather effects
      processTick: () => {
        const state = get();
        let resourceDelta: Partial<Resources> = {};
        let citizenDelta = 0;

        // Process weather tick first
        if (!replayingOffline) {
          state.processWeatherTick();
        }

        // Get prestige multipliers
        const productionMult = state.getProductionMultiplier();
        const citizenMult = state.getCitizenMultiplier();

        // V0.4: Calculate farm coverage for dwelling boost
        const farms = state.buildings.filter(b => b.type === 'farm' && b.isProducing);
        const dwellings = state.buildings.filter(b => b.type === 'dwelling' && b.isProducing);

        // Each farm level feeds that many dwellings (level 5 feeds 6)
        let totalFarmCoverage = farms.reduce((sum, f) => {
          const coverage = f.level === 5 ? 6 : f.level;
          return sum + coverage;
        }, 0);

        // Determine which dwellings are fed (first N dwellings by id order)
        const fedDwellings = Math.min(totalFarmCoverage, dwellings.length);
        const fedDwellingIds = new Set(dwellings.slice(0, fedDwellings).map(d => d.id));

        state.buildings.forEach(building => {
          if (!building.isProducing) return;

          const levelMult = LEVEL_MULTIPLIERS[building.level] || 1;
          // V0.5: Include weather multiplier
          const weatherMult = state.getWeatherMultiplier(building.type);
          // V0.6: Include research bonuses
          const researchMult = state.getResearchBonus('productionBonus', building.type)
            + state.getResearchBonus('allProductionBonus')
            + ((['smelter', 'loom', 'condenser'].includes(building.type))
              ? state.getResearchBonus('processingBonus')
              : 0);
          const totalMult = levelMult * productionMult * weatherMult * (1 + researchMult);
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
                  // V0.4: Apply food boost if this dwelling is fed
                  // V0.5: Include weather multiplier for citizens
                  const isFed = fedDwellingIds.has(building.id);
                  const foodMultiplier = isFed ? 2.0 : 1.0;
                  citizenDelta += def.baseProduction * levelMult * citizenMult * weatherMult * foodMultiplier;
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

            case 'farm':
              // V0.4: Farm produces sky berries
              resourceDelta.skyBerries = (resourceDelta.skyBerries || 0) + def.baseProduction * totalMult;
              break;

            case 'observatory':
              // V0.6: Observatory produces knowledge points
              const knowledgeGain = OBSERVATORY_BASE_PRODUCTION * levelMult * productionMult;
              set(s => ({
                research: {
                  ...s.research,
                  knowledgePoints: s.research.knowledgePoints + knowledgeGain,
                  totalKnowledgeEarned: s.research.totalKnowledgeEarned + knowledgeGain,
                },
              }));
              // V0.7: Update quest progress for knowledge
              state.updateQuestProgress('earnKnowledge', knowledgeGain);
              break;
          }
        });

        if (Object.keys(resourceDelta).length > 0) {
          state.updateResources(resourceDelta);

          // Track positive resource gains in stats. Read stats fresh: the weather
          // tick above may have updated them since `state` was captured.
          const currentStats = get().stats;
          const statsDelta: Partial<GameStats> = {};
          if (resourceDelta.cloudWisps && resourceDelta.cloudWisps > 0) {
            statsDelta.totalWispsCollected = currentStats.totalWispsCollected + resourceDelta.cloudWisps;
          }
          if (resourceDelta.freshWater && resourceDelta.freshWater > 0) {
            statsDelta.totalWaterCollected = currentStats.totalWaterCollected + resourceDelta.freshWater;
          }
          if (resourceDelta.skyOre && resourceDelta.skyOre > 0) {
            statsDelta.totalOreCollected = currentStats.totalOreCollected + resourceDelta.skyOre;
          }
          if (resourceDelta.metalIngots && resourceDelta.metalIngots > 0) {
            statsDelta.totalIngotsCollected = currentStats.totalIngotsCollected + resourceDelta.metalIngots;
          }
          if (resourceDelta.cloudCotton && resourceDelta.cloudCotton > 0) {
            statsDelta.totalCottonCollected = currentStats.totalCottonCollected + resourceDelta.cloudCotton;
          }
          if (resourceDelta.cloth && resourceDelta.cloth > 0) {
            statsDelta.totalClothCollected = currentStats.totalClothCollected + resourceDelta.cloth;
          }
          if (resourceDelta.skyBerries && resourceDelta.skyBerries > 0) {
            statsDelta.totalBerriesCollected = currentStats.totalBerriesCollected + resourceDelta.skyBerries;
          }

          if (Object.keys(statsDelta).length > 0) {
            set({ stats: { ...currentStats, ...statsDelta } });
          }

          // V0.7: Update quest progress for resource collection
          if (resourceDelta.cloudWisps && resourceDelta.cloudWisps > 0) {
            state.updateQuestProgress('collectResource', resourceDelta.cloudWisps, 'cloudWisps');
          }
          if (resourceDelta.freshWater && resourceDelta.freshWater > 0) {
            state.updateQuestProgress('collectResource', resourceDelta.freshWater, 'freshWater');
          }
          if (resourceDelta.skyOre && resourceDelta.skyOre > 0) {
            state.updateQuestProgress('collectResource', resourceDelta.skyOre, 'skyOre');
          }
          if (resourceDelta.metalIngots && resourceDelta.metalIngots > 0) {
            state.updateQuestProgress('collectResource', resourceDelta.metalIngots, 'metalIngots');
          }
          if (resourceDelta.skyBerries && resourceDelta.skyBerries > 0) {
            state.updateQuestProgress('collectResource', resourceDelta.skyBerries, 'skyBerries');
          }
        }
        if (citizenDelta > 0) {
          state.addCitizens(citizenDelta);
          // V0.7: Update quest progress for citizens
          state.updateQuestProgress('reachCitizens', citizenDelta);
        }

        if (replayingOffline) return;

        state.processAirshipTick();
        // V0.9: Process expedition tick
        state.processExpeditionTick();
        // V0.8: Process trading tick
        state.processTradingTick();
        set({ lastTickTime: Date.now() });

        // Check achievements periodically
        get().checkAchievements();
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

        // Replay every missed tick (elapsed is already capped at MAX_OFFLINE_MS)
        persistPaused = true;
        replayingOffline = true;
        try {
          for (let i = 0; i < ticksToProcess; i++) {
            state.processTick();
          }
        } finally {
          replayingOffline = false;
          persistPaused = false;
        }

        // Catch the clock-driven systems up once, then save
        state.processWeatherTick();
        state.processExpeditionTick();
        state.processTradingTick();
        set({ lastTickTime: now });
        get().checkAchievements();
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

      // Calculate resource caps - V0.6 with research storage boost
      calculateResourceCaps: () => {
        const state = get();
        const storageMult = state.getStorageMultiplier();
        // V0.6: Add research storage bonus
        const researchStorageBonus = state.getResearchBonus('storageBonus');
        const totalStorageMult = storageMult * (1 + researchStorageBonus);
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
          skyBerries: BASE_STORAGE.skyBerries + extraStorage,
        };

        return {
          cloudWisps: Math.floor(baseCaps.cloudWisps * totalStorageMult),
          freshWater: Math.floor(baseCaps.freshWater * totalStorageMult),
          skyOre: Math.floor(baseCaps.skyOre * totalStorageMult),
          metalIngots: Math.floor(baseCaps.metalIngots * totalStorageMult),
          cloudCotton: Math.floor(baseCaps.cloudCotton * totalStorageMult),
          cloth: Math.floor(baseCaps.cloth * totalStorageMult),
          skyBerries: Math.floor(baseCaps.skyBerries * totalStorageMult),
        };
      },

      resetGame: () => {
        const now = Date.now();
        set({
          buildings: [],
          resources: { ...STARTING_RESOURCES },
          resourceCaps: { ...BASE_STORAGE },
          citizens: STARTING_CITIZENS,
          lastTickTime: now,
          isInitialized: false,
          islands: [...DEFAULT_ISLANDS],
          currentIslandId: 'homestead',
          airships: [],
          prestige: { ...DEFAULT_PRESTIGE_STATE },
          // V0.5: Reset weather
          weather: {
            current: 'sunny',
            startTime: now,
            endTime: now + 180000,
            nextWeather: 'cloudy',
          },
          activeEvent: null,
          weatherChangeNotification: null,
          eventNotification: null,
          // V0.6: Reset research (keeps completed research through reset)
          // Note: Research persists through normal reset, only cleared on full reset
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

        // Track deliveries in stats
        const newStats = {
          ...state.stats,
          totalAirshipDeliveries: state.stats.totalAirshipDeliveries + completedAirships.length,
        };

        const remainingAirships = state.airships.filter(a => a.arrivalTime > now);
        set({ airships: remainingAirships, stats: newStats });

        // Check achievements after delivery
        get().checkAchievements();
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
            skyBerries: 0,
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

        // Check achievements after prestige
        get().checkAchievements();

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

        // Check achievements after buying upgrade
        get().checkAchievements();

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

      // V0.3: Achievement actions
      checkAchievements: () => {
        const state = get();
        const { stats, achievements, citizens, buildings, islands, prestige, resources, resourceCaps } = state;

        // Helper to check and unlock
        const check = (id: AchievementId, condition: boolean) => {
          if (condition && !achievements[id]?.unlockedAt) {
            state.unlockAchievement(id);
          }
        };

        // Resource achievements
        check('firstWisps', stats.totalWispsCollected >= 10);
        check('wispCollector', stats.totalWispsCollected >= 1000);
        check('wispHoarder', stats.totalWispsCollected >= 10000);
        check('waterWorks', stats.totalWaterCollected >= 500);
        check('metalMaster', stats.totalIngotsCollected >= 100);
        check('textileTycoon', stats.totalClothCollected >= 100);
        check('firstHarvest', stats.totalBerriesCollected >= 10);
        check('skyFarmer', stats.totalBerriesCollected >= 500);

        // Building achievements
        check('firstBuild', stats.totalBuildingsBuilt >= 1);
        check('builder', stats.totalBuildingsBuilt >= 10);
        check('architect', stats.totalBuildingsBuilt >= 50);
        check('merger', stats.maxBuildingLevel >= 3);
        check('masterMerger', stats.maxBuildingLevel >= MAX_BUILDING_LEVEL);

        // V0.4: Check efficientFeeder - farms feeding at least 5 dwellings
        const checkFarms = buildings.filter(b => b.type === 'farm' && b.isProducing);
        const checkDwellings = buildings.filter(b => b.type === 'dwelling' && b.isProducing);
        const farmCoverage = checkFarms.reduce((sum, f) => {
          const coverage = f.level === 5 ? 6 : f.level;
          return sum + coverage;
        }, 0);
        const fedDwellingCount = Math.min(farmCoverage, checkDwellings.length);
        check('efficientFeeder', fedDwellingCount >= 5);

        // Check fullSet - one of each building type
        const buildingTypes = new Set(buildings.map(b => b.type));
        const allTypes: BuildingType[] = [
          'wispCollector', 'condenser', 'dwelling', 'storage',
          'oreCollector', 'smelter', 'cottonField', 'loom', 'airshipDock', 'farm'
        ];
        const hasFullSet = allTypes.every(t => buildingTypes.has(t));
        check('fullSet', hasFullSet);

        // Citizen achievements
        check('firstCitizen', citizens >= 1);
        check('smallVillage', citizens >= 10);
        check('town', citizens >= 50);
        check('city', citizens >= 100);
        check('metropolis', citizens >= 500);

        // Island achievements
        check('islandHopper', islands.length >= 2);
        check('archipelago', islands.length >= DEFAULT_ISLANDS.length + UNLOCKABLE_ISLANDS.length); // All islands
        check('firstFlight', stats.totalAirshipDeliveries >= 1);
        check('tradeMaster', stats.totalAirshipDeliveries >= 10);

        // Prestige achievements
        check('firstAscension', prestige.prestigeCount >= 1);
        check('essenceCollector', prestige.totalEssenceEarned >= 100);

        // Check maxedOut - any prestige upgrade at max level
        const hasMaxedUpgrade = Object.entries(prestige.upgrades).some(([id, level]) => {
          const upgrade = PRESTIGE_UPGRADES[id as PrestigeUpgradeId];
          return level >= upgrade.maxLevel;
        });
        check('maxedOut', hasMaxedUpgrade);

        // Misc achievements
        // Check storageFull - any resource at capacity
        const isStorageFull = (
          resources.cloudWisps >= resourceCaps.cloudWisps ||
          resources.freshWater >= resourceCaps.freshWater ||
          resources.skyOre >= resourceCaps.skyOre ||
          resources.metalIngots >= resourceCaps.metalIngots ||
          resources.cloudCotton >= resourceCaps.cloudCotton ||
          resources.cloth >= resourceCaps.cloth ||
          resources.skyBerries >= resourceCaps.skyBerries
        );
        check('storageFull', isStorageFull);

        // Check efficientProduction - 5 different production buildings running
        const productionTypes: BuildingType[] = [
          'wispCollector', 'condenser', 'dwelling',
          'oreCollector', 'smelter', 'cottonField', 'loom', 'farm'
        ];
        const activeProductionTypes = new Set(
          buildings
            .filter(b => b.isProducing && productionTypes.includes(b.type))
            .map(b => b.type)
        );
        check('efficientProduction', activeProductionTypes.size >= 5);

        // V0.5: Weather achievements
        check('weatherWatcher', stats.weatherTypesExperienced.length >= 5);
        check('stormSurvivor', stats.stormsExperienced >= 10);
        check('luckyRainbow', stats.eventsExperienced >= 1);

        // V0.6: Research achievements
        const researchCount = state.research.completed.length;
        check('firstResearch', researchCount >= 1);
        check('researcher', researchCount >= 5);
        check('scholar', researchCount >= 10);
        check('masterScholar', researchCount >= 14);

        // V0.7: Quest achievements
        const totalQuestsCompleted = state.quests.totalDailyCompleted + state.quests.totalWeeklyCompleted;
        check('firstQuest', totalQuestsCompleted >= 1);
        check('questAdventurer', state.quests.totalDailyCompleted >= 10);
        check('weeklyWarrior', state.quests.totalWeeklyCompleted >= 5);
        check('questMaster', totalQuestsCompleted >= 50);

        // V0.8: Trading achievements
        check('firstTrade', stats.totalTradesCompleted >= 1);
        check('trader', stats.totalTradesCompleted >= 10);
        check('merchantFriend', stats.merchantsVisited >= 5);
        check('marketMaster', stats.totalTradesCompleted >= 50);
        check('bigSpender', stats.totalResourcesTraded >= 1000);

        // V0.9: Expedition achievements
        check('firstExpedition', stats.totalExpeditionsSent >= 1);
        check('explorer', stats.expeditionsSucceeded >= 10);
        check('expeditionMaster', stats.expeditionsSucceeded >= 50);
        check('artifactCollector', state.expeditions.artifacts.length >= 4);
        check('deepExplorer', stats.deepSkyDiveCompleted);
      },

      unlockAchievement: (id: AchievementId) => {
        const state = get();
        if (state.achievements[id]?.unlockedAt) return;

        const achievement = ACHIEVEMENTS[id];

        // Apply reward if any
        if (achievement.reward) {
          if (achievement.reward.type === 'wisps') {
            state.updateResources({ cloudWisps: achievement.reward.amount });
          } else if (achievement.reward.type === 'essence') {
            set({
              prestige: {
                ...state.prestige,
                skyEssence: state.prestige.skyEssence + achievement.reward.amount,
              },
            });
          }
        }

        // Mark as unlocked
        set({
          achievements: {
            ...state.achievements,
            [id]: {
              unlockedAt: Date.now(),
              notified: false,
            },
          },
        });
      },

      markAchievementNotified: (id: AchievementId) => {
        const state = get();
        if (!state.achievements[id]?.unlockedAt) return;

        set({
          achievements: {
            ...state.achievements,
            [id]: {
              ...state.achievements[id],
              notified: true,
            },
          },
        });
      },

      getUnlockedAchievements: () => {
        const achievements = get().achievements;
        return (Object.keys(achievements) as AchievementId[]).filter(
          id => achievements[id]?.unlockedAt
        );
      },

      getUnnotifiedAchievements: () => {
        const achievements = get().achievements;
        return (Object.keys(achievements) as AchievementId[]).filter(
          id => achievements[id]?.unlockedAt && !achievements[id]?.notified
        );
      },

      getAchievementProgress: (id: AchievementId) => {
        const target = ACHIEVEMENT_TARGETS[id];
        if (!target) return null;

        const state = get();
        const { stats, citizens, buildings, islands, prestige } = state;

        let current = 0;

        switch (id) {
          // Resource achievements
          case 'firstWisps':
          case 'wispCollector':
          case 'wispHoarder':
            current = stats.totalWispsCollected;
            break;
          case 'waterWorks':
            current = stats.totalWaterCollected;
            break;
          case 'metalMaster':
            current = stats.totalIngotsCollected;
            break;
          case 'textileTycoon':
            current = stats.totalClothCollected;
            break;
          case 'firstHarvest':
          case 'skyFarmer':
            current = stats.totalBerriesCollected;
            break;

          // Building achievements
          case 'firstBuild':
          case 'builder':
          case 'architect':
            current = stats.totalBuildingsBuilt;
            break;
          case 'fullSet':
            const buildingTypes = new Set(buildings.map(b => b.type));
            current = buildingTypes.size;
            break;
          case 'merger':
          case 'masterMerger':
            current = stats.maxBuildingLevel;
            break;
          case 'efficientFeeder':
            const progressFarms = buildings.filter(b => b.type === 'farm' && b.isProducing);
            const progressDwellings = buildings.filter(b => b.type === 'dwelling' && b.isProducing);
            const progressCoverage = progressFarms.reduce((sum, f) => {
              const cov = f.level === 5 ? 6 : f.level;
              return sum + cov;
            }, 0);
            current = Math.min(progressCoverage, progressDwellings.length);
            break;

          // Citizen achievements
          case 'firstCitizen':
          case 'smallVillage':
          case 'town':
          case 'city':
          case 'metropolis':
            current = Math.floor(citizens);
            break;

          // Island achievements
          case 'islandHopper':
          case 'archipelago':
            current = islands.length;
            break;
          case 'firstFlight':
          case 'tradeMaster':
            current = stats.totalAirshipDeliveries;
            break;

          // Prestige achievements
          case 'firstAscension':
            current = prestige.prestigeCount;
            break;
          case 'essenceCollector':
            current = prestige.totalEssenceEarned;
            break;

          // Misc
          case 'efficientProduction':
            const productionTypes: BuildingType[] = [
              'wispCollector', 'condenser', 'dwelling',
              'oreCollector', 'smelter', 'cottonField', 'loom', 'farm'
            ];
            const activeTypes = new Set(
              buildings
                .filter(b => b.isProducing && productionTypes.includes(b.type))
                .map(b => b.type)
            );
            current = activeTypes.size;
            break;

          // V0.5: Weather achievements
          case 'weatherWatcher':
            current = stats.weatherTypesExperienced.length;
            break;
          case 'stormSurvivor':
            current = stats.stormsExperienced;
            break;
          case 'luckyRainbow':
            current = stats.eventsExperienced >= 1 ? 1 : 0;
            break;

          // V0.6: Research achievements
          case 'firstResearch':
          case 'researcher':
          case 'scholar':
          case 'masterScholar':
            current = state.research.completed.length;
            break;

          // V0.7: Quest achievements
          case 'firstQuest':
          case 'questMaster':
            current = state.quests.totalDailyCompleted + state.quests.totalWeeklyCompleted;
            break;
          case 'questAdventurer':
            current = state.quests.totalDailyCompleted;
            break;
          case 'weeklyWarrior':
            current = state.quests.totalWeeklyCompleted;
            break;

          // V0.8: Trading achievements
          case 'firstTrade':
          case 'trader':
          case 'marketMaster':
            current = stats.totalTradesCompleted;
            break;
          case 'merchantFriend':
            current = stats.merchantsVisited;
            break;
          case 'bigSpender':
            current = stats.totalResourcesTraded;
            break;

          // V0.9: Expedition achievements
          case 'firstExpedition':
            current = stats.totalExpeditionsSent;
            break;
          case 'explorer':
          case 'expeditionMaster':
            current = stats.expeditionsSucceeded;
            break;
          case 'artifactCollector':
            current = state.expeditions.artifacts.length;
            break;
          case 'deepExplorer':
            current = stats.deepSkyDiveCompleted ? 1 : 0;
            break;

          default:
            return null;
        }

        return { current: Math.min(current, target), target };
      },

      // V0.5: Weather actions
      getWeatherMultiplier: (buildingType: BuildingType) => {
        const state = get();
        const weatherDef = WEATHER_DEFINITIONS[state.weather.current];
        let multiplier = 1.0;

        // V0.6: Get research bonuses for weather
        const penaltyReduction = state.getResearchBonus('weatherPenaltyReduction');
        const bonusIncrease = state.getResearchBonus('weatherBonusIncrease');

        // Apply weather effects
        for (const effect of weatherDef.effects) {
          if (effect.buildingType === buildingType || effect.buildingType === 'all') {
            let effectMult = effect.multiplier;
            // Apply research modifiers
            if (effectMult < 1) {
              // Penalty - reduce the penalty amount
              const penalty = 1 - effectMult;
              effectMult = 1 - (penalty * (1 - penaltyReduction));
            } else if (effectMult > 1) {
              // Bonus - increase the bonus amount
              const bonus = effectMult - 1;
              effectMult = 1 + (bonus * (1 + bonusIncrease));
            }
            multiplier *= effectMult;
          }
        }

        // Apply active event if any
        if (state.activeEvent) {
          const event = state.activeEvent;
          if (event.effect.buildingType === buildingType || event.effect.buildingType === 'all') {
            multiplier *= event.effect.multiplier;
          }
        }

        return multiplier;
      },

      processWeatherTick: () => {
        const state = get();
        const now = Date.now();

        // Check if weather should change
        if (now >= state.weather.endTime) {
          const nextWeather = state.weather.nextWeather;
          const duration = getWeatherDuration(nextWeather);

          // Track weather stats
          const newTypesExperienced = state.stats.weatherTypesExperienced.includes(nextWeather)
            ? state.stats.weatherTypesExperienced
            : [...state.stats.weatherTypesExperienced, nextWeather];

          const stormsExperienced = nextWeather === 'stormy'
            ? state.stats.stormsExperienced + 1
            : state.stats.stormsExperienced;

          set({
            weather: {
              current: nextWeather,
              startTime: now,
              endTime: now + duration,
              nextWeather: pickNextWeather(nextWeather),
            },
            weatherChangeNotification: nextWeather,
            stats: {
              ...state.stats,
              weatherTypesExperienced: newTypesExperienced,
              stormsExperienced,
            },
          });

          // Check achievements after weather change
          get().checkAchievements();

          // V0.7: Update quest progress for weather
          get().updateQuestProgress('experienceWeather', 1);
        }

        // Check for random event (small chance per tick)
        // V0.6: Apply event magnet research bonus
        const eventChanceBonus = state.getResearchBonus('eventChanceBonus');
        const adjustedEventChance = EVENT_CHECK_CHANCE * (1 + eventChanceBonus);
        if (!state.activeEvent && Math.random() < adjustedEventChance) {
          state.triggerRandomEvent();
        }

        // Clear expired event
        if (state.activeEvent && now >= state.activeEvent.startTime + state.activeEvent.durationMs) {
          set({ activeEvent: null });
        }
      },

      triggerRandomEvent: () => {
        const state = get();
        if (state.activeEvent) return; // Already have an active event

        // Roll for each event type
        const eventTypes: EventType[] = ['wispSwarm', 'rainbow', 'calmSkies'];

        for (const eventType of eventTypes) {
          const eventDef = RANDOM_EVENTS[eventType];
          if (Math.random() < eventDef.chance) {
            const now = Date.now();
            const event: GameEvent = {
              type: eventDef.type,
              name: eventDef.name,
              icon: eventDef.icon,
              description: eventDef.description,
              effect: eventDef.effect,
              durationMs: eventDef.durationMs,
              startTime: now,
            };

            set({
              activeEvent: event,
              eventNotification: event,
              stats: {
                ...state.stats,
                eventsExperienced: state.stats.eventsExperienced + 1,
              },
            });

            // Check achievements after event (for rainbow achievement)
            get().checkAchievements();
            return; // Only trigger one event at a time
          }
        }
      },

      clearWeatherNotification: () => {
        set({ weatherChangeNotification: null });
      },

      clearEventNotification: () => {
        set({ eventNotification: null });
      },

      // V0.6: Research actions
      unlockResearch: (researchId: ResearchId) => {
        const state = get();
        const research = RESEARCH_DEFINITIONS[researchId];

        if (!research) return false;
        if (state.research.completed.includes(researchId)) return false;
        if (!canUnlockResearch(researchId, state.research.completed)) return false;
        if (state.research.knowledgePoints < research.cost) return false;

        set({
          research: {
            ...state.research,
            knowledgePoints: state.research.knowledgePoints - research.cost,
            completed: [...state.research.completed, researchId],
          },
        });

        // Recalculate storage if storage bonus research was unlocked
        if (research.effect.type === 'storageBonus') {
          set({ resourceCaps: get().calculateResourceCaps() });
        }

        // Check achievements
        get().checkAchievements();

        // V0.7: Update quest progress for research
        get().updateQuestProgress('completeResearch', 1);

        return true;
      },

      canAffordResearch: (researchId: ResearchId) => {
        const state = get();
        const research = RESEARCH_DEFINITIONS[researchId];
        if (!research) return false;
        return state.research.knowledgePoints >= research.cost;
      },

      getResearchBonus: (effectType: string, target?: string) => {
        const state = get();
        let bonus = 0;

        for (const researchId of state.research.completed) {
          const research = RESEARCH_DEFINITIONS[researchId];
          if (research.effect.type === effectType) {
            if (!target || !research.effect.target || research.effect.target === target) {
              bonus += research.effect.value;
            }
          }
        }

        return bonus;
      },

      hasResearch: (researchId: ResearchId) => {
        return get().research.completed.includes(researchId);
      },

      getAvailableResearch: () => {
        const state = get();
        const available: ResearchId[] = [];

        for (const researchId of Object.keys(RESEARCH_DEFINITIONS) as ResearchId[]) {
          if (canUnlockResearch(researchId, state.research.completed)) {
            available.push(researchId);
          }
        }

        return available;
      },

      // V0.7: Quest actions
      initializeQuests: () => {
        const state = get();
        const now = Date.now();
        let newQuests = { ...state.quests };
        let questsChanged = false;

        // Check for daily reset
        if (shouldResetDaily(state.quests.lastDailyReset)) {
          const dailyQuests = selectRandomQuests(DAILY_QUEST_POOL, DAILY_QUEST_COUNT);
          newQuests = {
            ...newQuests,
            dailyQuests: dailyQuests.map(q => ({
              definitionId: q.id,
              progress: 0,
              completed: false,
              claimed: false,
            })),
            lastDailyReset: now,
          };
          questsChanged = true;
        }

        // Check for weekly reset
        if (shouldResetWeekly(state.quests.lastWeeklyReset)) {
          const weeklyQuests = selectRandomQuests(WEEKLY_QUEST_POOL, WEEKLY_QUEST_COUNT);
          newQuests = {
            ...newQuests,
            weeklyQuests: weeklyQuests.map(q => ({
              definitionId: q.id,
              progress: 0,
              completed: false,
              claimed: false,
            })),
            lastWeeklyReset: now,
            dailyCompletedThisWeek: 0,
          };
          questsChanged = true;
        }

        if (questsChanged) {
          set({ quests: newQuests });
        }
      },

      updateQuestProgress: (objectiveType: string, amount: number, target?: string) => {
        const state = get();
        let questsUpdated = false;
        const newDailyQuests = [...state.quests.dailyQuests];
        const newWeeklyQuests = [...state.quests.weeklyQuests];

        // Helper to update a quest
        const updateQuest = (quest: ActiveQuest): ActiveQuest => {
          if (quest.completed || quest.claimed) return quest;

          const def = getQuestDefinition(quest.definitionId);
          if (!def) return quest;

          const obj = def.objective;
          if (obj.type !== objectiveType) return quest;

          // Check target match for resource/building specific quests
          if (obj.resourceType && obj.resourceType !== target) return quest;
          if (obj.buildingType && obj.buildingType !== target) return quest;

          const newProgress = Math.min(quest.progress + amount, obj.target);
          const nowCompleted = newProgress >= obj.target;

          if (newProgress !== quest.progress) {
            questsUpdated = true;
            return {
              ...quest,
              progress: newProgress,
              completed: nowCompleted,
            };
          }

          return quest;
        };

        // Update daily quests
        for (let i = 0; i < newDailyQuests.length; i++) {
          newDailyQuests[i] = updateQuest(newDailyQuests[i]);
        }

        // Update weekly quests
        for (let i = 0; i < newWeeklyQuests.length; i++) {
          newWeeklyQuests[i] = updateQuest(newWeeklyQuests[i]);
        }

        if (questsUpdated) {
          set({
            quests: {
              ...state.quests,
              dailyQuests: newDailyQuests,
              weeklyQuests: newWeeklyQuests,
            },
          });
        }
      },

      claimQuestReward: (questId: string, questType: 'daily' | 'weekly') => {
        const state = get();
        const questList = questType === 'daily' ? state.quests.dailyQuests : state.quests.weeklyQuests;
        const questIndex = questList.findIndex(q => q.definitionId === questId);

        if (questIndex === -1) return false;

        const quest = questList[questIndex];
        if (!quest.completed || quest.claimed) return false;

        const def = getQuestDefinition(questId);
        if (!def) return false;

        // Apply reward
        if (def.reward.type === 'wisps') {
          state.updateResources({ cloudWisps: def.reward.amount });
        } else if (def.reward.type === 'essence') {
          set({
            prestige: {
              ...state.prestige,
              skyEssence: state.prestige.skyEssence + def.reward.amount,
            },
          });
        } else if (def.reward.type === 'knowledge') {
          set({
            research: {
              ...state.research,
              knowledgePoints: state.research.knowledgePoints + def.reward.amount,
            },
          });
        }

        // Mark as claimed and update stats
        const newQuestList = [...questList];
        newQuestList[questIndex] = { ...quest, claimed: true };

        const isDaily = questType === 'daily';
        const newQuests = {
          ...state.quests,
          dailyQuests: isDaily ? newQuestList : state.quests.dailyQuests,
          weeklyQuests: isDaily ? state.quests.weeklyQuests : newQuestList,
          totalDailyCompleted: isDaily ? state.quests.totalDailyCompleted + 1 : state.quests.totalDailyCompleted,
          totalWeeklyCompleted: isDaily ? state.quests.totalWeeklyCompleted : state.quests.totalWeeklyCompleted + 1,
          dailyCompletedThisWeek: isDaily ? state.quests.dailyCompletedThisWeek + 1 : state.quests.dailyCompletedThisWeek,
        };

        set({ quests: newQuests });

        // Update weekly quest progress for "complete daily quests" objective
        if (isDaily) {
          get().updateQuestProgress('completeDailyQuests', 1);
        }

        // Check achievements
        get().checkAchievements();

        return true;
      },

      getActiveQuests: () => {
        const state = get();
        return {
          daily: state.quests.dailyQuests,
          weekly: state.quests.weeklyQuests,
        };
      },

      // V0.8: Trading actions
      hasTradingPost: () => {
        return get().buildings.some(b => b.type === 'tradingPost');
      },

      executeTrade: (from: ResourceType, to: ResourceType, amount: number) => {
        const state = get();

        // Must have trading post
        if (!state.hasTradingPost()) return false;

        // Check resources
        if (state.resources[from] < amount) return false;

        // Get exchange rate
        const exchangeRate = getExchangeRate(from, to);
        if (!exchangeRate) return false;

        // Apply fluctuation
        const fluctuatedRate = getFluctuatedRate(
          exchangeRate.rate,
          state.trading.rateFluctuation[from],
          state.trading.rateFluctuation[to]
        );

        const amountReceived = Math.floor(amount * fluctuatedRate);
        if (amountReceived <= 0) return false;

        // Execute trade
        const delta: Partial<Resources> = {
          [from]: -amount,
          [to]: amountReceived,
        };
        state.updateResources(delta);

        // Track stats
        const newStats = {
          ...state.stats,
          totalTradesCompleted: state.stats.totalTradesCompleted + 1,
          totalResourcesTraded: state.stats.totalResourcesTraded + amount,
        };

        set({
          stats: newStats,
          trading: {
            ...state.trading,
            totalTradesCompleted: state.trading.totalTradesCompleted + 1,
            totalResourcesTraded: state.trading.totalResourcesTraded + amount,
          },
        });

        // Update quest progress
        state.updateQuestProgress('completeTrade', 1);
        state.updateQuestProgress('tradeResource', amount, from);

        // Check achievements
        get().checkAchievements();

        return true;
      },

      executeMerchantDeal: (dealId: string) => {
        const state = get();
        const merchant = state.trading.currentMerchant;

        if (!merchant) return false;
        if (!state.hasTradingPost()) return false;

        const dealIndex = merchant.deals.findIndex(d => d.id === dealId);
        if (dealIndex === -1) return false;

        const deal = merchant.deals[dealIndex];
        if (deal.tradesUsed >= deal.maxTrades) return false;

        // Check resources
        if (state.resources[deal.from] < deal.fromAmount) return false;

        // Execute deal
        const delta: Partial<Resources> = {
          [deal.from]: -deal.fromAmount,
          [deal.to]: deal.toAmount,
        };
        state.updateResources(delta);

        // Update deal usage
        const newDeals = [...merchant.deals];
        newDeals[dealIndex] = { ...deal, tradesUsed: deal.tradesUsed + 1 };

        // Track stats
        const newStats = {
          ...state.stats,
          totalTradesCompleted: state.stats.totalTradesCompleted + 1,
          totalResourcesTraded: state.stats.totalResourcesTraded + deal.fromAmount,
        };

        set({
          stats: newStats,
          trading: {
            ...state.trading,
            currentMerchant: { ...merchant, deals: newDeals },
            totalTradesCompleted: state.trading.totalTradesCompleted + 1,
            totalResourcesTraded: state.trading.totalResourcesTraded + deal.fromAmount,
          },
        });

        // Update quest progress
        state.updateQuestProgress('completeTrade', 1);
        state.updateQuestProgress('tradeWithMerchant', 1);
        state.updateQuestProgress('tradeResource', deal.fromAmount, deal.from);

        // Check achievements
        get().checkAchievements();

        return true;
      },

      processTradingTick: () => {
        const state = get();

        // Only process if player has trading post
        if (!state.hasTradingPost()) return;

        const now = Date.now();

        // Check if current merchant has expired
        if (state.trading.currentMerchant && now >= state.trading.currentMerchant.expiresAt) {
          set(s => ({
            trading: {
              ...s.trading,
              currentMerchant: null,
            },
          }));
        }

        // Check if merchant should spawn
        if (shouldSpawnMerchant(state.trading.lastMerchantTime, state.trading.currentMerchant)) {
          const newMerchant = generateMerchant();

          set(s => ({
            trading: {
              ...s.trading,
              currentMerchant: newMerchant,
              lastMerchantTime: now,
            },
            merchantNotification: newMerchant,
            stats: {
              ...s.stats,
              merchantsVisited: s.stats.merchantsVisited + 1,
            },
          }));
        }

        // Check if rates should update
        if (shouldUpdateRates(state.trading.lastRateUpdate)) {
          const newFluctuations = generateRateFluctuations();

          set(s => ({
            trading: {
              ...s.trading,
              rateFluctuation: newFluctuations,
              lastRateUpdate: now,
            },
          }));
        }
      },

      getCurrentMerchant: () => {
        const state = get();
        const now = Date.now();

        // Return null if merchant has expired
        if (state.trading.currentMerchant && now >= state.trading.currentMerchant.expiresAt) {
          return null;
        }

        return state.trading.currentMerchant;
      },

      clearMerchantNotification: () => {
        set({ merchantNotification: null });
      },

      getFluctuatedRates: () => {
        const state = get();
        return state.trading.rateFluctuation as Record<string, number>;
      },

      // V0.9: Expedition actions
      startExpedition: (expeditionId: ExpeditionId, citizenCount: number) => {
        const state = get();
        const definition = EXPEDITION_DEFINITIONS[expeditionId];

        // Validate
        if (!definition) return false;
        if (state.expeditions.activeExpeditions.length >= state.expeditions.maxSlots) return false;
        if (citizenCount < definition.minCitizens || citizenCount > definition.maxCitizens) return false;
        if (state.citizens < citizenCount) return false;

        // Check cooldown
        const cooldownEnd = state.expeditions.expeditionCooldowns[expeditionId] || 0;
        if (Date.now() < cooldownEnd) return false;

        const now = Date.now();
        const duration = calculateDuration(definition, state.expeditions.artifacts);

        const expedition: ActiveExpedition = {
          id: `${expeditionId}_${now}`,
          definitionId: expeditionId,
          citizensSent: citizenCount,
          departureTime: now,
          arrivalTime: now + duration,
          status: 'active',
        };

        // Deduct citizens and start expedition
        set({
          citizens: state.citizens - citizenCount,
          expeditions: {
            ...state.expeditions,
            activeExpeditions: [...state.expeditions.activeExpeditions, expedition],
            expeditionCooldowns: {
              ...state.expeditions.expeditionCooldowns,
              [expeditionId]: now + definition.cooldownMs,
            },
            totalExpeditionsSent: state.expeditions.totalExpeditionsSent + 1,
            totalCitizensExplored: state.expeditions.totalCitizensExplored + citizenCount,
          },
          stats: {
            ...state.stats,
            totalExpeditionsSent: state.stats.totalExpeditionsSent + 1,
            totalCitizensExplored: state.stats.totalCitizensExplored + citizenCount,
          },
        });

        // Quest progress
        state.updateQuestProgress('startExpedition', 1);

        // Check achievements after starting
        get().checkAchievements();

        return true;
      },

      processExpeditionTick: () => {
        const state = get();
        const now = Date.now();

        const completedExpeditions: ActiveExpedition[] = [];
        const stillActive: ActiveExpedition[] = [];

        for (const expedition of state.expeditions.activeExpeditions) {
          if (now >= expedition.arrivalTime && expedition.status === 'active') {
            const definition = EXPEDITION_DEFINITIONS[expedition.definitionId];
            const successRate = calculateSuccessRate(definition, state.expeditions.artifacts);
            const success = Math.random() < successRate;

            if (success) {
              const rewards = calculateRewards(definition, expedition.citizensSent, state.expeditions.artifacts);

              // Check for artifact discovery
              if (Math.random() < definition.artifactChance) {
                const availableArtifacts = (Object.keys(ARTIFACTS) as ArtifactId[]).filter(
                  a => !state.expeditions.artifacts.includes(a)
                );

                if (availableArtifacts.length > 0) {
                  const foundArtifact = availableArtifacts[Math.floor(Math.random() * availableArtifacts.length)];
                  rewards.artifact = foundArtifact;
                }
              }

              completedExpeditions.push({
                ...expedition,
                status: 'completed',
                rewards,
              });
            } else {
              completedExpeditions.push({
                ...expedition,
                status: 'failed',
              });
            }
          } else {
            stillActive.push(expedition);
          }
        }

        if (completedExpeditions.length > 0) {
          // Return citizens from completed expeditions
          const citizensReturning = completedExpeditions.reduce((sum, e) => sum + e.citizensSent, 0);
          const succeededCount = completedExpeditions.filter(e => e.status === 'completed').length;
          const failedCount = completedExpeditions.filter(e => e.status === 'failed').length;

          // Check if any deep sky dive completed
          const deepSkyDiveCompleted = completedExpeditions.some(
            e => e.definitionId === 'deepSkyDive' && e.status === 'completed'
          ) || state.stats.deepSkyDiveCompleted;

          set({
            citizens: state.citizens + citizensReturning,
            expeditions: {
              ...state.expeditions,
              activeExpeditions: stillActive,
              completedExpeditions: [...state.expeditions.completedExpeditions, ...completedExpeditions],
            },
            expeditionNotification: completedExpeditions[0], // Notify first completion
            stats: {
              ...state.stats,
              expeditionsSucceeded: state.stats.expeditionsSucceeded + succeededCount,
              expeditionsFailed: state.stats.expeditionsFailed + failedCount,
              deepSkyDiveCompleted,
            },
          });

          // Quest progress
          for (const exp of completedExpeditions) {
            if (exp.status === 'completed') {
              state.updateQuestProgress('completeExpedition', 1);
            }
          }

          get().checkAchievements();
        }
      },

      claimExpeditionReward: (expeditionInstanceId: string) => {
        const state = get();
        const expeditionIndex = state.expeditions.completedExpeditions.findIndex(
          e => e.id === expeditionInstanceId
        );

        if (expeditionIndex === -1) return false;

        const expedition = state.expeditions.completedExpeditions[expeditionIndex];

        // Can claim both completed (with rewards) and failed (no rewards)
        if (expedition.status === 'active') return false;

        // Apply rewards if expedition succeeded
        if (expedition.status === 'completed' && expedition.rewards) {
          if (expedition.rewards.resources) {
            state.updateResources(expedition.rewards.resources);
          }

          if (expedition.rewards.essence) {
            set({
              prestige: {
                ...state.prestige,
                skyEssence: state.prestige.skyEssence + expedition.rewards.essence,
              },
            });
          }

          // Collect artifact
          if (expedition.rewards.artifact && !state.expeditions.artifacts.includes(expedition.rewards.artifact)) {
            set({
              expeditions: {
                ...state.expeditions,
                artifacts: [...state.expeditions.artifacts, expedition.rewards.artifact],
                totalArtifactsFound: state.expeditions.totalArtifactsFound + 1,
              },
              stats: {
                ...state.stats,
                totalArtifactsFound: state.stats.totalArtifactsFound + 1,
              },
            });
          }
        }

        // Remove from completed list
        const newCompleted = state.expeditions.completedExpeditions.filter(
          e => e.id !== expeditionInstanceId
        );

        set({
          expeditions: {
            ...get().expeditions,
            completedExpeditions: newCompleted,
          },
        });

        get().checkAchievements();
        return true;
      },

      getAvailableExpeditions: () => {
        const state = get();
        const now = Date.now();
        const available: ExpeditionId[] = [];

        for (const [id, definition] of Object.entries(EXPEDITION_DEFINITIONS)) {
          const cooldownEnd = state.expeditions.expeditionCooldowns[id as ExpeditionId] || 0;
          if (now >= cooldownEnd) {
            available.push(id as ExpeditionId);
          }
        }

        return available;
      },

      getActiveExpeditions: () => {
        return get().expeditions.activeExpeditions;
      },

      clearExpeditionNotification: () => {
        set({ expeditionNotification: null });
      },

      getArtifactBonus: (effectType: string) => {
        const state = get();
        let bonus = 0;

        for (const artifactId of state.expeditions.artifacts) {
          const artifact = ARTIFACTS[artifactId];
          if (artifact.effect.type === effectType) {
            bonus += artifact.effect.value;
          }
        }

        return bonus;
      },
    }),
    {
      name: 'skybound-game-storage-v9',
      storage: pausableStorage,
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
        stats: state.stats,
        achievements: state.achievements,
        // V0.5: Weather state
        weather: state.weather,
        activeEvent: state.activeEvent,
        // V0.6: Research state
        research: state.research,
        // V0.7: Quest state
        quests: state.quests,
        // V0.8: Trading state
        trading: state.trading,
        // V0.9: Expedition state
        expeditions: state.expeditions,
      }),
      migrate: (persistedState: any, version: number) => {
        let state = { ...persistedState };

        // V0.1 -> V0.2 migration
        if (version < 2) {
          state = {
            ...state,
            resources: {
              cloudWisps: state.resources?.cloudWisps || 50,
              freshWater: state.resources?.freshWater || 10,
              skyOre: state.resources?.skyOre || 0,
              metalIngots: state.resources?.metalIngots || 0,
              cloudCotton: state.resources?.cloudCotton || 0,
              cloth: state.resources?.cloth || 0,
            },
            resourceCaps: {
              cloudWisps: state.resourceCaps?.cloudWisps || 100,
              freshWater: state.resourceCaps?.freshWater || 50,
              skyOre: state.resourceCaps?.skyOre || 100,
              metalIngots: state.resourceCaps?.metalIngots || 50,
              cloudCotton: state.resourceCaps?.cloudCotton || 100,
              cloth: state.resourceCaps?.cloth || 50,
            },
            buildings: (state.buildings || []).map((b: any) => ({
              ...b,
              islandId: b.islandId || 'homestead',
            })),
            islands: state.islands || [...DEFAULT_ISLANDS],
            currentIslandId: state.currentIslandId || 'homestead',
            airships: state.airships || [],
            prestige: state.prestige || { ...DEFAULT_PRESTIGE_STATE },
          };
        }

        // V0.2 -> V0.3 migration: Add stats and achievements
        if (version < 3) {
          // Estimate stats from current game state
          const buildings = state.buildings || [];
          const maxLevel = buildings.reduce(
            (max: number, b: any) => Math.max(max, b.level || 1),
            1
          );

          state = {
            ...state,
            stats: state.stats || {
              ...DEFAULT_STATS,
              totalBuildingsBuilt: buildings.length,
              maxBuildingLevel: maxLevel,
              // Estimate some resource totals from current resources
              totalWispsCollected: Math.max(state.resources?.cloudWisps || 0, 10),
              totalWaterCollected: Math.max(state.resources?.freshWater || 0, 0),
              totalOreCollected: state.resources?.skyOre || 0,
              totalIngotsCollected: state.resources?.metalIngots || 0,
              totalCottonCollected: state.resources?.cloudCotton || 0,
              totalClothCollected: state.resources?.cloth || 0,
            },
            achievements: state.achievements || { ...DEFAULT_ACHIEVEMENTS },
          };
        }

        // V0.3 -> V0.4 migration: Add skyBerries and farming stats
        if (version < 4) {
          state = {
            ...state,
            resources: {
              ...state.resources,
              skyBerries: state.resources?.skyBerries || 0,
            },
            resourceCaps: {
              ...state.resourceCaps,
              skyBerries: state.resourceCaps?.skyBerries || 100,
            },
            stats: {
              ...state.stats,
              totalBerriesCollected: state.stats?.totalBerriesCollected || 0,
            },
          };
        }

        // V0.4 -> V0.5 migration: Add weather system
        if (version < 5) {
          const now = Date.now();
          state = {
            ...state,
            weather: {
              current: 'sunny' as WeatherType,
              startTime: now,
              endTime: now + 180000,
              nextWeather: 'cloudy' as WeatherType,
            },
            activeEvent: null,
            stats: {
              ...state.stats,
              weatherTypesExperienced: ['sunny'] as WeatherType[],
              stormsExperienced: 0,
              eventsExperienced: 0,
            },
          };
        }

        // V0.5 -> V0.6 migration: Add research system
        if (version < 6) {
          state = {
            ...state,
            research: {
              completed: [] as ResearchId[],
              knowledgePoints: 0,
              totalKnowledgeEarned: 0,
            },
          };
        }

        // V0.6 -> V0.7 migration: Add quest system
        if (version < 7) {
          state = {
            ...state,
            quests: {
              dailyQuests: [],
              weeklyQuests: [],
              lastDailyReset: 0,
              lastWeeklyReset: 0,
              totalDailyCompleted: 0,
              totalWeeklyCompleted: 0,
              dailyCompletedThisWeek: 0,
            },
          };
        }

        // V0.7 -> V0.8 migration: Add trading system
        if (version < 8) {
          state = {
            ...state,
            trading: {
              hasTradingPost: false,
              currentMerchant: null,
              lastMerchantTime: 0,
              totalTradesCompleted: 0,
              totalResourcesTraded: 0,
              rateFluctuation: {
                cloudWisps: 1.0,
                freshWater: 1.0,
                skyOre: 1.0,
                metalIngots: 1.0,
                cloudCotton: 1.0,
                cloth: 1.0,
                skyBerries: 1.0,
              },
              lastRateUpdate: 0,
            },
            stats: {
              ...state.stats,
              totalTradesCompleted: 0,
              totalResourcesTraded: 0,
              merchantsVisited: 0,
            },
          };
        }

        // V0.8 -> V0.9 migration: Add expedition system
        if (version < 9) {
          state = {
            ...state,
            expeditions: {
              activeExpeditions: [],
              completedExpeditions: [],
              artifacts: [],
              expeditionCooldowns: {},
              maxSlots: 1,
              totalExpeditionsSent: 0,
              totalCitizensExplored: 0,
              totalArtifactsFound: 0,
            },
            stats: {
              ...state.stats,
              totalExpeditionsSent: 0,
              totalCitizensExplored: 0,
              totalArtifactsFound: 0,
              expeditionsSucceeded: 0,
              expeditionsFailed: 0,
              deepSkyDiveCompleted: false,
            },
          };
        }

        return state;
      },
      version: 9,
    }
  )
);
