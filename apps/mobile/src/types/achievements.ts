// Achievement system types and definitions

export type AchievementCategory =
  | 'resources'
  | 'buildings'
  | 'citizens'
  | 'islands'
  | 'prestige'
  | 'misc';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: AchievementCategory;
  reward?: {
    type: 'wisps' | 'essence' | 'storage';
    amount: number;
  };
}

export interface AchievementProgress {
  unlockedAt?: number; // timestamp when unlocked, undefined if locked
  notified: boolean; // whether player has seen the unlock notification
}

export type AchievementId = keyof typeof ACHIEVEMENT_DEFS;

// Achievement definitions
const ACHIEVEMENT_DEFS = {
  // Resource achievements
  firstWisps: {
    id: 'firstWisps',
    name: 'First Light',
    description: 'Collect 10 Cloud Wisps',
    icon: '✨',
    category: 'resources' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 5 },
  },
  wispCollector: {
    id: 'wispCollector',
    name: 'Wisp Collector',
    description: 'Collect 1,000 Cloud Wisps total',
    icon: '💫',
    category: 'resources' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 50 },
  },
  wispHoarder: {
    id: 'wispHoarder',
    name: 'Wisp Hoarder',
    description: 'Collect 10,000 Cloud Wisps total',
    icon: '🌟',
    category: 'resources' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
  waterWorks: {
    id: 'waterWorks',
    name: 'Water Works',
    description: 'Collect 500 Fresh Water total',
    icon: '💧',
    category: 'resources' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 25 },
  },
  metalMaster: {
    id: 'metalMaster',
    name: 'Metal Master',
    description: 'Collect 100 Metal Ingots total',
    icon: '🔩',
    category: 'resources' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 30 },
  },
  textileTycoon: {
    id: 'textileTycoon',
    name: 'Textile Tycoon',
    description: 'Collect 100 Cloth total',
    icon: '🧵',
    category: 'resources' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 30 },
  },
  firstHarvest: {
    id: 'firstHarvest',
    name: 'First Harvest',
    description: 'Collect 10 Sky Berries',
    icon: '🫐',
    category: 'resources' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 15 },
  },
  skyFarmer: {
    id: 'skyFarmer',
    name: 'Sky Farmer',
    description: 'Collect 500 Sky Berries total',
    icon: '🌾',
    category: 'resources' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 40 },
  },

  // Building achievements
  firstBuild: {
    id: 'firstBuild',
    name: 'First Steps',
    description: 'Build your first building',
    icon: '🏠',
    category: 'buildings' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 10 },
  },
  builder: {
    id: 'builder',
    name: 'Builder',
    description: 'Build 10 buildings',
    icon: '🏗️',
    category: 'buildings' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 25 },
  },
  architect: {
    id: 'architect',
    name: 'Architect',
    description: 'Build 50 buildings',
    icon: '🏛️',
    category: 'buildings' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 3 },
  },
  fullSet: {
    id: 'fullSet',
    name: 'Full Set',
    description: 'Build one of each building type',
    icon: '🎯',
    category: 'buildings' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
  merger: {
    id: 'merger',
    name: 'Merger',
    description: 'Merge buildings to create a level 3 building',
    icon: '🔀',
    category: 'buildings' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 20 },
  },
  masterMerger: {
    id: 'masterMerger',
    name: 'Master Merger',
    description: 'Merge buildings to create a level 4 building',
    icon: '⚡',
    category: 'buildings' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
  efficientFeeder: {
    id: 'efficientFeeder',
    name: 'Efficient Feeder',
    description: 'Feed 5 dwellings with farms',
    icon: '🍽️',
    category: 'buildings' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 3 },
  },

  // Citizen achievements
  firstCitizen: {
    id: 'firstCitizen',
    name: 'First Citizen',
    description: 'Attract your first citizen',
    icon: '👤',
    category: 'citizens' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 10 },
  },
  smallVillage: {
    id: 'smallVillage',
    name: 'Small Village',
    description: 'Reach 10 citizens',
    icon: '🏘️',
    category: 'citizens' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 25 },
  },
  town: {
    id: 'town',
    name: 'Town',
    description: 'Reach 50 citizens',
    icon: '🌆',
    category: 'citizens' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 50 },
  },
  city: {
    id: 'city',
    name: 'City',
    description: 'Reach 100 citizens',
    icon: '🏙️',
    category: 'citizens' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
  metropolis: {
    id: 'metropolis',
    name: 'Metropolis',
    description: 'Reach 500 citizens',
    icon: '🌃',
    category: 'citizens' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 20 },
  },

  // Island achievements
  islandHopper: {
    id: 'islandHopper',
    name: 'Island Hopper',
    description: 'Unlock a second island',
    icon: '🏝️',
    category: 'islands' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 50 },
  },
  archipelago: {
    id: 'archipelago',
    name: 'Archipelago',
    description: 'Unlock all islands',
    icon: '🗺️',
    category: 'islands' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 10 },
  },
  firstFlight: {
    id: 'firstFlight',
    name: 'First Flight',
    description: 'Send your first airship',
    icon: '🎈',
    category: 'islands' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 30 },
  },
  tradeMaster: {
    id: 'tradeMaster',
    name: 'Trade Master',
    description: 'Complete 10 airship deliveries',
    icon: '📦',
    category: 'islands' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },

  // Prestige achievements
  firstAscension: {
    id: 'firstAscension',
    name: 'First Ascension',
    description: 'Prestige for the first time',
    icon: '🌅',
    category: 'prestige' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
  essenceCollector: {
    id: 'essenceCollector',
    name: 'Essence Collector',
    description: 'Collect 100 Sky Essence total',
    icon: '💎',
    category: 'prestige' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 10 },
  },
  maxedOut: {
    id: 'maxedOut',
    name: 'Maxed Out',
    description: 'Max out any prestige upgrade',
    icon: '🏆',
    category: 'prestige' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 15 },
  },

  // Misc achievements
  storageFull: {
    id: 'storageFull',
    name: 'Overflowing',
    description: 'Fill any resource storage to capacity',
    icon: '📦',
    category: 'misc' as AchievementCategory,
  },
  efficientProduction: {
    id: 'efficientProduction',
    name: 'Efficient',
    description: 'Have 5 different production buildings running at once',
    icon: '⚙️',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 40 },
  },

  // V0.5: Weather achievements
  weatherWatcher: {
    id: 'weatherWatcher',
    name: 'Weather Watcher',
    description: 'Experience all 5 weather types',
    icon: '🌤️',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 50 },
  },
  stormSurvivor: {
    id: 'stormSurvivor',
    name: 'Storm Survivor',
    description: 'Produce resources during 10 storms',
    icon: '⛈️',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 3 },
  },
  luckyRainbow: {
    id: 'luckyRainbow',
    name: 'Lucky Rainbow',
    description: 'Experience a rainbow event',
    icon: '🌈',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },

  // V0.6: Research achievements
  firstResearch: {
    id: 'firstResearch',
    name: 'Curious Mind',
    description: 'Complete your first research',
    icon: '🔬',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 25 },
  },
  researcher: {
    id: 'researcher',
    name: 'Researcher',
    description: 'Complete 5 researches',
    icon: '🔭',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 50 },
  },
  scholar: {
    id: 'scholar',
    name: 'Scholar',
    description: 'Complete 10 researches',
    icon: '📚',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
  masterScholar: {
    id: 'masterScholar',
    name: 'Master Scholar',
    description: 'Complete all researches',
    icon: '🎓',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 15 },
  },

  // V0.7: Quest achievements
  firstQuest: {
    id: 'firstQuest',
    name: 'Task Starter',
    description: 'Complete your first quest',
    icon: '📋',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 20 },
  },
  questAdventurer: {
    id: 'questAdventurer',
    name: 'Quest Adventurer',
    description: 'Complete 10 daily quests',
    icon: '📜',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 50 },
  },
  weeklyWarrior: {
    id: 'weeklyWarrior',
    name: 'Weekly Warrior',
    description: 'Complete 5 weekly quests',
    icon: '🏅',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
  questMaster: {
    id: 'questMaster',
    name: 'Quest Master',
    description: 'Complete 50 quests total',
    icon: '👑',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 10 },
  },

  // V0.8: Trading achievements
  firstTrade: {
    id: 'firstTrade',
    name: 'First Trade',
    description: 'Complete your first trade',
    icon: '🤝',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 25 },
  },
  trader: {
    id: 'trader',
    name: 'Trader',
    description: 'Complete 10 trades',
    icon: '🏪',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 50 },
  },
  merchantFriend: {
    id: 'merchantFriend',
    name: 'Merchant Friend',
    description: 'Trade with 5 visiting merchants',
    icon: '🧳',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 3 },
  },
  marketMaster: {
    id: 'marketMaster',
    name: 'Market Master',
    description: 'Complete 50 trades',
    icon: '📈',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 10 },
  },
  bigSpender: {
    id: 'bigSpender',
    name: 'Big Spender',
    description: 'Trade 1000 resources total',
    icon: '💰',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },

  // V0.9: Expedition achievements
  firstExpedition: {
    id: 'firstExpedition',
    name: 'First Expedition',
    description: 'Send your first expedition',
    icon: '🔍',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 30 },
  },
  explorer: {
    id: 'explorer',
    name: 'Explorer',
    description: 'Complete 10 expeditions',
    icon: '🧭',
    category: 'misc' as AchievementCategory,
    reward: { type: 'wisps' as const, amount: 75 },
  },
  expeditionMaster: {
    id: 'expeditionMaster',
    name: 'Expedition Master',
    description: 'Complete 50 expeditions',
    icon: '🏛️',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 10 },
  },
  artifactCollector: {
    id: 'artifactCollector',
    name: 'Artifact Collector',
    description: 'Collect all 4 artifacts',
    icon: '🔮',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 15 },
  },
  deepExplorer: {
    id: 'deepExplorer',
    name: 'Deep Explorer',
    description: 'Complete a Deep Sky Dive expedition',
    icon: '🌌',
    category: 'misc' as AchievementCategory,
    reward: { type: 'essence' as const, amount: 5 },
  },
} as const;

// Typed view of the table, so optional fields like `reward` are readable on any entry
export const ACHIEVEMENTS: Record<AchievementId, Achievement> = ACHIEVEMENT_DEFS;

// Helper to get achievement by id
export function getAchievement(id: AchievementId): Achievement {
  return ACHIEVEMENTS[id];
}

// Category display info
export const CATEGORY_INFO: Record<AchievementCategory, { name: string; icon: string }> = {
  resources: { name: 'Resources', icon: '💎' },
  buildings: { name: 'Buildings', icon: '🏠' },
  citizens: { name: 'Citizens', icon: '👥' },
  islands: { name: 'Islands', icon: '🏝️' },
  prestige: { name: 'Prestige', icon: '✨' },
  misc: { name: 'Miscellaneous', icon: '🎮' },
};

// Achievement progress targets for numeric achievements
export const ACHIEVEMENT_TARGETS: Partial<Record<AchievementId, number>> = {
  // Resources
  firstWisps: 10,
  wispCollector: 1000,
  wispHoarder: 10000,
  waterWorks: 500,
  metalMaster: 100,
  textileTycoon: 100,
  firstHarvest: 10,
  skyFarmer: 500,
  // Buildings
  firstBuild: 1,
  builder: 10,
  architect: 50,
  fullSet: 10, // 10 building types (includes farm)
  merger: 3, // level 3
  masterMerger: 4, // max building level
  efficientFeeder: 5, // 5 dwellings fed
  // Citizens
  firstCitizen: 1,
  smallVillage: 10,
  town: 50,
  city: 100,
  metropolis: 500,
  // Islands
  islandHopper: 2,
  archipelago: 3, // homestead + 2 unlockable islands
  firstFlight: 1,
  tradeMaster: 10,
  // Prestige
  firstAscension: 1,
  essenceCollector: 100,
  // Misc - these don't have simple numeric targets
  efficientProduction: 5,
  // V0.5: Weather
  weatherWatcher: 5,
  stormSurvivor: 10,
  luckyRainbow: 1,
  // V0.6: Research
  firstResearch: 1,
  researcher: 5,
  scholar: 10,
  masterScholar: 14, // Total number of researches
  // V0.7: Quests
  firstQuest: 1,
  questAdventurer: 10,
  weeklyWarrior: 5,
  questMaster: 50,
  // V0.8: Trading
  firstTrade: 1,
  trader: 10,
  merchantFriend: 5,
  marketMaster: 50,
  bigSpender: 1000,
  // V0.9: Expeditions
  firstExpedition: 1,
  explorer: 10,
  expeditionMaster: 50,
  artifactCollector: 4,
  deepExplorer: 1,
};

// Format relative time for unlock timestamps
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return days === 1 ? 'Yesterday' : `${days} days ago`;
  }
  if (hours > 0) {
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  if (minutes > 0) {
    return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
  }
  return 'Just now';
}
