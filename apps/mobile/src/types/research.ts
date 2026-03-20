// Research system types for V0.6

export type ResearchCategory = 'production' | 'efficiency' | 'expansion' | 'weather';

export type ResearchId =
  // Production branch
  | 'advancedWispCollection'
  | 'cloudCondensation'
  | 'deepMining'
  | 'masterProduction'
  // Efficiency branch
  | 'resourceConservation'
  | 'advancedStorage'
  | 'quickProcessing'
  | 'masterEfficiency'
  // Expansion branch
  | 'largerIslands'
  | 'fasterAirships'
  | 'extendedReach'
  // Weather branch
  | 'weatherResistance'
  | 'stormMastery'
  | 'eventMagnet';

export interface ResearchDefinition {
  id: ResearchId;
  name: string;
  description: string;
  category: ResearchCategory;
  icon: string;
  cost: number; // Knowledge points required
  prerequisites: ResearchId[]; // Must complete these first
  effect: ResearchEffect;
}

export type ResearchEffectType =
  | 'productionBonus' // Multiplier to specific building production
  | 'allProductionBonus' // Multiplier to all production
  | 'costReduction' // Reduce building costs
  | 'storageBonus' // Increase storage capacity
  | 'gridSizeBonus' // Increase island grid size
  | 'airshipSpeedBonus' // Reduce airship travel time
  | 'weatherPenaltyReduction' // Reduce negative weather effects
  | 'weatherBonusIncrease' // Increase positive weather effects
  | 'eventChanceBonus' // Increase random event chance
  | 'citizenBonus' // Boost citizen production
  | 'processingBonus'; // Boost converter buildings (smelter, loom, condenser)

export interface ResearchEffect {
  type: ResearchEffectType;
  value: number; // e.g., 0.15 = 15% bonus
  target?: string; // Optional: specific building type or resource
}

export interface ResearchState {
  completed: ResearchId[];
  knowledgePoints: number;
  totalKnowledgeEarned: number;
}

export const DEFAULT_RESEARCH_STATE: ResearchState = {
  completed: [],
  knowledgePoints: 0,
  totalKnowledgeEarned: 0,
};
