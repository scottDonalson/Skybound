// Prestige system types for V0.3

// Prestige upgrade types
export type PrestigeUpgradeId =
  | 'productionBoost'
  | 'startingResources'
  | 'storageBoost'
  | 'citizenBoost';

// Individual upgrade definition
export interface PrestigeUpgrade {
  id: PrestigeUpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;  // Cost = baseCost * (costMultiplier ^ level)
  effectPerLevel: number;  // e.g., 0.1 = 10% per level
}

// Player's prestige state
export interface PrestigeState {
  skyEssence: number;
  totalEssenceEarned: number;
  prestigeCount: number;
  upgrades: Record<PrestigeUpgradeId, number>;  // upgrade id -> level
}

// Prestige upgrade definitions
export const PRESTIGE_UPGRADES: Record<PrestigeUpgradeId, PrestigeUpgrade> = {
  productionBoost: {
    id: 'productionBoost',
    name: 'Sky Winds',
    description: '+10% production speed per level',
    maxLevel: 10,
    baseCost: 5,
    costMultiplier: 2,
    effectPerLevel: 0.10,
  },
  startingResources: {
    id: 'startingResources',
    name: 'Head Start',
    description: '+50 starting wisps & water per level',
    maxLevel: 5,
    baseCost: 10,
    costMultiplier: 2,
    effectPerLevel: 50,
  },
  storageBoost: {
    id: 'storageBoost',
    name: 'Deep Vaults',
    description: '+25% storage capacity per level',
    maxLevel: 8,
    baseCost: 15,
    costMultiplier: 2,
    effectPerLevel: 0.25,
  },
  citizenBoost: {
    id: 'citizenBoost',
    name: 'Welcoming Skies',
    description: '+10% citizen production per level',
    maxLevel: 10,
    baseCost: 20,
    costMultiplier: 2,
    effectPerLevel: 0.10,
  },
};

// Minimum citizens required to prestige
export const MIN_CITIZENS_TO_PRESTIGE = 50;

// Calculate Sky Essence earned from citizens
export const calculateEssenceGain = (citizens: number): number => {
  if (citizens < MIN_CITIZENS_TO_PRESTIGE) return 0;
  return Math.floor(Math.sqrt(citizens) * 10);
};

// Calculate upgrade cost at a given level
export const getUpgradeCost = (upgrade: PrestigeUpgrade, currentLevel: number): number => {
  if (currentLevel >= upgrade.maxLevel) return Infinity;
  return Math.floor(upgrade.baseCost * Math.pow(upgrade.costMultiplier, currentLevel));
};

// Calculate total bonus from an upgrade
export const getUpgradeBonus = (upgradeId: PrestigeUpgradeId, level: number): number => {
  const upgrade = PRESTIGE_UPGRADES[upgradeId];
  return upgrade.effectPerLevel * level;
};

// Default prestige state for new players
export const DEFAULT_PRESTIGE_STATE: PrestigeState = {
  skyEssence: 0,
  totalEssenceEarned: 0,
  prestigeCount: 0,
  upgrades: {
    productionBoost: 0,
    startingResources: 0,
    storageBoost: 0,
    citizenBoost: 0,
  },
};
