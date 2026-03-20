// Expedition system types for V0.9
import { ResourceType } from './index';

export type ExpeditionId =
  | 'cloudScouting'
  | 'stormChasing'
  | 'ancientRuins'
  | 'deepSkyDive'
  | 'tradeRoute';

export type ArtifactId =
  | 'skyCompass'
  | 'ancientMap'
  | 'explorersCharm'
  | 'stormGlass';

export interface ExpeditionReward {
  resources?: Partial<Record<ResourceType, number>>;
  essence?: number;
  artifact?: ArtifactId;
}

export interface ExpeditionDefinition {
  id: ExpeditionId;
  name: string;
  icon: string;
  description: string;
  durationMs: number;
  minCitizens: number;
  maxCitizens: number;
  successRate: number; // 0.0 - 1.0
  cooldownMs: number;
  baseRewards: ExpeditionReward;
  artifactChance: number; // 0.0 - 1.0
}

export interface ActiveExpedition {
  id: string; // Unique instance ID
  definitionId: ExpeditionId;
  citizensSent: number;
  departureTime: number;
  arrivalTime: number;
  status: 'active' | 'completed' | 'failed';
  rewards?: ExpeditionReward;
}

export interface Artifact {
  id: ArtifactId;
  name: string;
  icon: string;
  description: string;
  effect: {
    type: 'successRate' | 'duration' | 'rewards' | 'essenceMultiplier';
    value: number;
  };
}

export interface ExpeditionState {
  activeExpeditions: ActiveExpedition[];
  completedExpeditions: ActiveExpedition[];
  artifacts: ArtifactId[];
  expeditionCooldowns: Record<ExpeditionId, number>; // Timestamp when available
  maxSlots: number;
  totalExpeditionsSent: number;
  totalCitizensExplored: number;
  totalArtifactsFound: number;
}

export const DEFAULT_EXPEDITION_STATE: ExpeditionState = {
  activeExpeditions: [],
  completedExpeditions: [],
  artifacts: [],
  expeditionCooldowns: {} as Record<ExpeditionId, number>,
  maxSlots: 1,
  totalExpeditionsSent: 0,
  totalCitizensExplored: 0,
  totalArtifactsFound: 0,
};
