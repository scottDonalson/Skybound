// Quest system configuration for V0.7
import { QuestDefinition } from '../types/quests';

// Daily quest pool - 3 random quests selected each day
export const DAILY_QUEST_POOL: QuestDefinition[] = [
  {
    id: 'daily_wisps_100',
    name: 'Wisp Gatherer',
    description: 'Collect 100 Cloud Wisps',
    icon: '\u2601\uFE0F', // ☁️
    type: 'daily',
    objective: { type: 'collectResource', target: 100, resourceType: 'cloudWisps' },
    reward: { type: 'wisps', amount: 25 },
  },
  {
    id: 'daily_wisps_250',
    name: 'Wisp Hunter',
    description: 'Collect 250 Cloud Wisps',
    icon: '\u2601\uFE0F',
    type: 'daily',
    objective: { type: 'collectResource', target: 250, resourceType: 'cloudWisps' },
    reward: { type: 'wisps', amount: 50 },
  },
  {
    id: 'daily_water_50',
    name: 'Water Works',
    description: 'Collect 50 Fresh Water',
    icon: '\uD83D\uDCA7', // 💧
    type: 'daily',
    objective: { type: 'collectResource', target: 50, resourceType: 'freshWater' },
    reward: { type: 'wisps', amount: 20 },
  },
  {
    id: 'daily_water_100',
    name: 'Hydration Station',
    description: 'Collect 100 Fresh Water',
    icon: '\uD83D\uDCA7',
    type: 'daily',
    objective: { type: 'collectResource', target: 100, resourceType: 'freshWater' },
    reward: { type: 'wisps', amount: 40 },
  },
  {
    id: 'daily_ore_30',
    name: 'Ore Miner',
    description: 'Collect 30 Sky Ore',
    icon: '\uD83E\uDEA8', // 🪨
    type: 'daily',
    objective: { type: 'collectResource', target: 30, resourceType: 'skyOre' },
    reward: { type: 'wisps', amount: 25 },
  },
  {
    id: 'daily_ingots_15',
    name: 'Metal Smith',
    description: 'Produce 15 Metal Ingots',
    icon: '\uD83D\uDD29', // 🔩
    type: 'daily',
    objective: { type: 'collectResource', target: 15, resourceType: 'metalIngots' },
    reward: { type: 'wisps', amount: 30 },
  },
  {
    id: 'daily_berries_25',
    name: 'Berry Picker',
    description: 'Collect 25 Sky Berries',
    icon: '\uD83E\uDED0', // 🫐
    type: 'daily',
    objective: { type: 'collectResource', target: 25, resourceType: 'skyBerries' },
    reward: { type: 'wisps', amount: 20 },
  },
  {
    id: 'daily_build_2',
    name: 'Builder',
    description: 'Build 2 buildings',
    icon: '\uD83C\uDFD7\uFE0F', // 🏗️
    type: 'daily',
    objective: { type: 'buildBuildings', target: 2 },
    reward: { type: 'wisps', amount: 30 },
  },
  {
    id: 'daily_build_3',
    name: 'Construction Crew',
    description: 'Build 3 buildings',
    icon: '\uD83C\uDFD7\uFE0F',
    type: 'daily',
    objective: { type: 'buildBuildings', target: 3 },
    reward: { type: 'wisps', amount: 45 },
  },
  {
    id: 'daily_merge_1',
    name: 'Combiner',
    description: 'Merge buildings once',
    icon: '\uD83D\uDD00', // 🔀
    type: 'daily',
    objective: { type: 'mergeBuildings', target: 1 },
    reward: { type: 'wisps', amount: 25 },
  },
  {
    id: 'daily_merge_2',
    name: 'Fusion Expert',
    description: 'Merge buildings twice',
    icon: '\uD83D\uDD00',
    type: 'daily',
    objective: { type: 'mergeBuildings', target: 2 },
    reward: { type: 'wisps', amount: 40 },
  },
  {
    id: 'daily_citizens_5',
    name: 'Population Growth',
    description: 'Gain 5 citizens',
    icon: '\uD83D\uDC65', // 👥
    type: 'daily',
    objective: { type: 'reachCitizens', target: 5 },
    reward: { type: 'wisps', amount: 35 },
  },
  {
    id: 'daily_weather_1',
    name: 'Weather Watcher',
    description: 'Experience a weather change',
    icon: '\uD83C\uDF24\uFE0F', // 🌤️
    type: 'daily',
    objective: { type: 'experienceWeather', target: 1 },
    reward: { type: 'wisps', amount: 20 },
  },
  {
    id: 'daily_knowledge_10',
    name: 'Knowledge Seeker',
    description: 'Earn 10 Knowledge points',
    icon: '\uD83D\uDCDA', // 📚
    type: 'daily',
    objective: { type: 'earnKnowledge', target: 10 },
    reward: { type: 'knowledge', amount: 5 },
  },
];

// Weekly quest pool - 2 random quests selected each week
export const WEEKLY_QUEST_POOL: QuestDefinition[] = [
  {
    id: 'weekly_wisps_2000',
    name: 'Wisp Tycoon',
    description: 'Collect 2,000 Cloud Wisps',
    icon: '\uD83C\uDF1F', // 🌟
    type: 'weekly',
    objective: { type: 'collectResource', target: 2000, resourceType: 'cloudWisps' },
    reward: { type: 'essence', amount: 3 },
  },
  {
    id: 'weekly_water_500',
    name: 'Water Baron',
    description: 'Collect 500 Fresh Water',
    icon: '\uD83D\uDCA7',
    type: 'weekly',
    objective: { type: 'collectResource', target: 500, resourceType: 'freshWater' },
    reward: { type: 'essence', amount: 2 },
  },
  {
    id: 'weekly_ingots_100',
    name: 'Iron Master',
    description: 'Produce 100 Metal Ingots',
    icon: '\uD83D\uDD29',
    type: 'weekly',
    objective: { type: 'collectResource', target: 100, resourceType: 'metalIngots' },
    reward: { type: 'essence', amount: 3 },
  },
  {
    id: 'weekly_build_10',
    name: 'Master Builder',
    description: 'Build 10 buildings',
    icon: '\uD83C\uDFDB\uFE0F', // 🏛️
    type: 'weekly',
    objective: { type: 'buildBuildings', target: 10 },
    reward: { type: 'essence', amount: 3 },
  },
  {
    id: 'weekly_merge_5',
    name: 'Fusion Master',
    description: 'Merge buildings 5 times',
    icon: '\u26A1', // ⚡
    type: 'weekly',
    objective: { type: 'mergeBuildings', target: 5 },
    reward: { type: 'essence', amount: 2 },
  },
  {
    id: 'weekly_citizens_50',
    name: 'Town Founder',
    description: 'Gain 50 citizens',
    icon: '\uD83C\uDFD8\uFE0F', // 🏘️
    type: 'weekly',
    objective: { type: 'reachCitizens', target: 50 },
    reward: { type: 'essence', amount: 4 },
  },
  {
    id: 'weekly_dailies_5',
    name: 'Dedicated Worker',
    description: 'Complete 5 daily quests',
    icon: '\u2705', // ✅
    type: 'weekly',
    objective: { type: 'completeDailyQuests', target: 5 },
    reward: { type: 'essence', amount: 5 },
  },
  {
    id: 'weekly_research_2',
    name: 'Scholar',
    description: 'Complete 2 researches',
    icon: '\uD83D\uDD2C', // 🔬
    type: 'weekly',
    objective: { type: 'completeResearch', target: 2 },
    reward: { type: 'essence', amount: 3 },
  },
  {
    id: 'weekly_knowledge_100',
    name: 'Knowledge Master',
    description: 'Earn 100 Knowledge points',
    icon: '\uD83C\uDF93', // 🎓
    type: 'weekly',
    objective: { type: 'earnKnowledge', target: 100 },
    reward: { type: 'knowledge', amount: 25 },
  },
  {
    id: 'weekly_weather_5',
    name: 'Storm Chaser',
    description: 'Experience 5 weather changes',
    icon: '\u26C8\uFE0F', // ⛈️
    type: 'weekly',
    objective: { type: 'experienceWeather', target: 5 },
    reward: { type: 'essence', amount: 2 },
  },
];

// Get quest definition by ID
export function getQuestDefinition(id: string): QuestDefinition | undefined {
  return [...DAILY_QUEST_POOL, ...WEEKLY_QUEST_POOL].find(q => q.id === id);
}

// Select random quests from a pool
export function selectRandomQuests(pool: QuestDefinition[], count: number): QuestDefinition[] {
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

// Check if daily reset is needed (resets at midnight local time)
export function shouldResetDaily(lastReset: number): boolean {
  if (lastReset === 0) return true;

  const now = new Date();
  const lastResetDate = new Date(lastReset);

  // Check if we're on a different day
  return now.toDateString() !== lastResetDate.toDateString();
}

// Check if weekly reset is needed (resets on Monday)
export function shouldResetWeekly(lastReset: number): boolean {
  if (lastReset === 0) return true;

  const now = new Date();
  const lastResetDate = new Date(lastReset);

  // Get the Monday of the current week
  const currentMonday = new Date(now);
  currentMonday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  currentMonday.setHours(0, 0, 0, 0);

  // Get the Monday of the last reset week
  const lastResetMonday = new Date(lastResetDate);
  lastResetMonday.setDate(lastResetDate.getDate() - ((lastResetDate.getDay() + 6) % 7));
  lastResetMonday.setHours(0, 0, 0, 0);

  return currentMonday.getTime() > lastResetMonday.getTime();
}

// Get time until next daily reset
export function getTimeUntilDailyReset(): number {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow.getTime() - now.getTime();
}

// Get time until next weekly reset (Monday midnight)
export function getTimeUntilWeeklyReset(): number {
  const now = new Date();
  const nextMonday = new Date(now);
  const daysUntilMonday = (8 - now.getDay()) % 7 || 7;
  nextMonday.setDate(now.getDate() + daysUntilMonday);
  nextMonday.setHours(0, 0, 0, 0);
  return nextMonday.getTime() - now.getTime();
}

// Format time remaining
export function formatTimeRemaining(ms: number): string {
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return `${days}d ${remainingHours}h`;
  }

  return `${hours}h ${minutes}m`;
}
