// Research system configuration for V0.6
import {
  ResearchId,
  ResearchDefinition,
  ResearchCategory,
} from '../types/research';

export const RESEARCH_DEFINITIONS: Record<ResearchId, ResearchDefinition> = {
  // === Production Branch ===
  advancedWispCollection: {
    id: 'advancedWispCollection',
    name: 'Advanced Wisp Collection',
    description: '+20% wisp collector production',
    category: 'production',
    icon: '\u2601\uFE0F', // ☁️
    cost: 50,
    prerequisites: [],
    effect: { type: 'productionBonus', value: 0.20, target: 'wispCollector' },
  },
  cloudCondensation: {
    id: 'cloudCondensation',
    name: 'Cloud Condensation',
    description: '+20% condenser production',
    category: 'production',
    icon: '\uD83D\uDCA7', // 💧
    cost: 75,
    prerequisites: ['advancedWispCollection'],
    effect: { type: 'productionBonus', value: 0.20, target: 'condenser' },
  },
  deepMining: {
    id: 'deepMining',
    name: 'Deep Mining',
    description: '+25% ore collector production',
    category: 'production',
    icon: '\u26CF\uFE0F', // ⛏️
    cost: 100,
    prerequisites: ['advancedWispCollection'],
    effect: { type: 'productionBonus', value: 0.25, target: 'oreCollector' },
  },
  masterProduction: {
    id: 'masterProduction',
    name: 'Master Production',
    description: '+15% all production',
    category: 'production',
    icon: '\u2B50', // ⭐
    cost: 200,
    prerequisites: ['cloudCondensation', 'deepMining'],
    effect: { type: 'allProductionBonus', value: 0.15 },
  },

  // === Efficiency Branch ===
  resourceConservation: {
    id: 'resourceConservation',
    name: 'Resource Conservation',
    description: '-15% building costs',
    category: 'efficiency',
    icon: '\uD83D\uDCB0', // 💰
    cost: 60,
    prerequisites: [],
    effect: { type: 'costReduction', value: 0.15 },
  },
  advancedStorage: {
    id: 'advancedStorage',
    name: 'Advanced Storage',
    description: '+30% storage capacity',
    category: 'efficiency',
    icon: '\uD83D\uDCE6', // 📦
    cost: 80,
    prerequisites: ['resourceConservation'],
    effect: { type: 'storageBonus', value: 0.30 },
  },
  quickProcessing: {
    id: 'quickProcessing',
    name: 'Quick Processing',
    description: '+25% smelter and loom production',
    category: 'efficiency',
    icon: '\u2699\uFE0F', // ⚙️
    cost: 100,
    prerequisites: ['resourceConservation'],
    effect: { type: 'processingBonus', value: 0.25 },
  },
  masterEfficiency: {
    id: 'masterEfficiency',
    name: 'Master Efficiency',
    description: '+20% storage and -10% more costs',
    category: 'efficiency',
    icon: '\uD83D\uDC8E', // 💎
    cost: 200,
    prerequisites: ['advancedStorage', 'quickProcessing'],
    effect: { type: 'storageBonus', value: 0.20 },
  },

  // === Expansion Branch ===
  largerIslands: {
    id: 'largerIslands',
    name: 'Larger Islands',
    description: '+1 grid size on secondary islands',
    category: 'expansion',
    icon: '\uD83C\uDFDD\uFE0F', // 🏝️
    cost: 150,
    prerequisites: [],
    effect: { type: 'gridSizeBonus', value: 1 },
  },
  fasterAirships: {
    id: 'fasterAirships',
    name: 'Faster Airships',
    description: '-30% airship travel time',
    category: 'expansion',
    icon: '\uD83C\uDF88', // 🎈
    cost: 120,
    prerequisites: ['largerIslands'],
    effect: { type: 'airshipSpeedBonus', value: 0.30 },
  },
  extendedReach: {
    id: 'extendedReach',
    name: 'Extended Reach',
    description: '+50% airship cargo capacity',
    category: 'expansion',
    icon: '\uD83D\uDE80', // 🚀
    cost: 180,
    prerequisites: ['fasterAirships'],
    effect: { type: 'airshipSpeedBonus', value: 0.50 },
  },

  // === Weather Branch ===
  weatherResistance: {
    id: 'weatherResistance',
    name: 'Weather Resistance',
    description: 'Reduce weather penalties by 50%',
    category: 'weather',
    icon: '\uD83C\uDF27\uFE0F', // 🌧️
    cost: 80,
    prerequisites: [],
    effect: { type: 'weatherPenaltyReduction', value: 0.50 },
  },
  stormMastery: {
    id: 'stormMastery',
    name: 'Storm Mastery',
    description: '+25% weather bonuses',
    category: 'weather',
    icon: '\u26C8\uFE0F', // ⛈️
    cost: 120,
    prerequisites: ['weatherResistance'],
    effect: { type: 'weatherBonusIncrease', value: 0.25 },
  },
  eventMagnet: {
    id: 'eventMagnet',
    name: 'Event Magnet',
    description: '+100% random event chance',
    category: 'weather',
    icon: '\uD83C\uDF08', // 🌈
    cost: 150,
    prerequisites: ['stormMastery'],
    effect: { type: 'eventChanceBonus', value: 1.0 },
  },
};

// Category display info
export const CATEGORY_INFO: Record<ResearchCategory, { name: string; icon: string; color: string }> = {
  production: { name: 'Production', icon: '\u2699\uFE0F', color: '#4CAF50' },
  efficiency: { name: 'Efficiency', icon: '\uD83D\uDCA1', color: '#2196F3' },
  expansion: { name: 'Expansion', icon: '\uD83C\uDF0D', color: '#FF9800' },
  weather: { name: 'Weather', icon: '\u2600\uFE0F', color: '#9C27B0' },
};

// Get all researches in a category
export function getResearchByCategory(category: ResearchCategory): ResearchDefinition[] {
  return Object.values(RESEARCH_DEFINITIONS).filter(r => r.category === category);
}

// Check if a research can be unlocked (prerequisites met)
export function canUnlockResearch(researchId: ResearchId, completed: ResearchId[]): boolean {
  const research = RESEARCH_DEFINITIONS[researchId];
  if (!research) return false;
  if (completed.includes(researchId)) return false;
  return research.prerequisites.every(prereq => completed.includes(prereq));
}

// Get total research count
export function getTotalResearchCount(): number {
  return Object.keys(RESEARCH_DEFINITIONS).length;
}

// Observatory knowledge production rate (per second at level 1)
export const OBSERVATORY_BASE_PRODUCTION = 0.1; // 1 knowledge per 10 seconds
