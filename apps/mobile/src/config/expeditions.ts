// Expedition configuration for V0.9
import {
  ExpeditionId,
  ExpeditionDefinition,
  ExpeditionReward,
  ArtifactId,
  Artifact,
} from '../types/expeditions';
import { ResourceType } from '../types';

export const EXPEDITION_DEFINITIONS: Record<ExpeditionId, ExpeditionDefinition> = {
  cloudScouting: {
    id: 'cloudScouting',
    name: 'Cloud Scouting',
    icon: '🔍',
    description: 'A quick survey of nearby clouds',
    durationMs: 120000, // 2 min
    minCitizens: 1,
    maxCitizens: 3,
    successRate: 0.95,
    cooldownMs: 60000, // 1 min
    baseRewards: {
      resources: { cloudWisps: 50, freshWater: 20 },
    },
    artifactChance: 0.02,
  },
  stormChasing: {
    id: 'stormChasing',
    name: 'Storm Chasing',
    icon: '⛈️',
    description: 'Brave the storms for greater rewards',
    durationMs: 300000, // 5 min
    minCitizens: 3,
    maxCitizens: 5,
    successRate: 0.80,
    cooldownMs: 180000, // 3 min
    baseRewards: {
      resources: { cloudWisps: 150 },
      essence: 2,
    },
    artifactChance: 0.05,
  },
  ancientRuins: {
    id: 'ancientRuins',
    name: 'Ancient Ruins',
    icon: '🏛️',
    description: 'Explore mysterious floating ruins',
    durationMs: 600000, // 10 min
    minCitizens: 5,
    maxCitizens: 10,
    successRate: 0.70,
    cooldownMs: 300000, // 5 min
    baseRewards: {
      resources: { metalIngots: 30, cloth: 20 },
      essence: 5,
    },
    artifactChance: 0.15,
  },
  deepSkyDive: {
    id: 'deepSkyDive',
    name: 'Deep Sky Dive',
    icon: '🌌',
    description: 'Venture into the unknown depths',
    durationMs: 1200000, // 20 min
    minCitizens: 10,
    maxCitizens: 15,
    successRate: 0.60,
    cooldownMs: 600000, // 10 min
    baseRewards: {
      resources: { cloudWisps: 300, metalIngots: 50, cloth: 30 },
      essence: 10,
    },
    artifactChance: 0.25,
  },
  tradeRoute: {
    id: 'tradeRoute',
    name: 'Trade Route',
    icon: '🧭',
    description: 'Establish trade connections',
    durationMs: 480000, // 8 min
    minCitizens: 5,
    maxCitizens: 8,
    successRate: 0.85,
    cooldownMs: 240000, // 4 min
    baseRewards: {
      resources: { cloudWisps: 100, freshWater: 50, skyOre: 30 },
    },
    artifactChance: 0.08,
  },
};

export const ARTIFACTS: Record<ArtifactId, Artifact> = {
  skyCompass: {
    id: 'skyCompass',
    name: 'Sky Compass',
    icon: '🧭',
    description: '+10% expedition success rate',
    effect: { type: 'successRate', value: 0.10 },
  },
  ancientMap: {
    id: 'ancientMap',
    name: 'Ancient Map',
    icon: '🗺️',
    description: '-15% expedition duration',
    effect: { type: 'duration', value: -0.15 },
  },
  explorersCharm: {
    id: 'explorersCharm',
    name: "Explorer's Charm",
    icon: '🔮',
    description: '+20% expedition rewards',
    effect: { type: 'rewards', value: 0.20 },
  },
  stormGlass: {
    id: 'stormGlass',
    name: 'Storm Glass',
    icon: '⚗️',
    description: '2x essence from expeditions',
    effect: { type: 'essenceMultiplier', value: 2.0 },
  },
};

// Helper functions
export function getExpeditionDefinition(id: ExpeditionId): ExpeditionDefinition {
  return EXPEDITION_DEFINITIONS[id];
}

export function calculateRewards(
  definition: ExpeditionDefinition,
  citizensSent: number,
  artifacts: ArtifactId[]
): ExpeditionReward {
  // Scale rewards based on citizens (diminishing returns)
  const citizenMultiplier = 1 + Math.log2(citizensSent) * 0.3;

  // Apply artifact bonuses
  let rewardMultiplier = 1.0;
  let essenceMultiplier = 1.0;
  for (const artifactId of artifacts) {
    const artifact = ARTIFACTS[artifactId];
    if (artifact.effect.type === 'rewards') {
      rewardMultiplier += artifact.effect.value;
    }
    if (artifact.effect.type === 'essenceMultiplier') {
      essenceMultiplier = artifact.effect.value;
    }
  }

  const rewards: ExpeditionReward = {};

  if (definition.baseRewards.resources) {
    rewards.resources = {};
    for (const [resource, amount] of Object.entries(definition.baseRewards.resources)) {
      if (amount) {
        rewards.resources[resource as ResourceType] =
          Math.floor(amount * citizenMultiplier * rewardMultiplier);
      }
    }
  }

  if (definition.baseRewards.essence) {
    rewards.essence = Math.floor(
      definition.baseRewards.essence * citizenMultiplier * rewardMultiplier * essenceMultiplier
    );
  }

  return rewards;
}

export function calculateSuccessRate(
  definition: ExpeditionDefinition,
  artifacts: ArtifactId[]
): number {
  let successRate = definition.successRate;

  for (const artifactId of artifacts) {
    const artifact = ARTIFACTS[artifactId];
    if (artifact.effect.type === 'successRate') {
      successRate += artifact.effect.value;
    }
  }

  return Math.min(1.0, successRate);
}

export function calculateDuration(
  definition: ExpeditionDefinition,
  artifacts: ArtifactId[]
): number {
  let duration = definition.durationMs;

  for (const artifactId of artifacts) {
    const artifact = ARTIFACTS[artifactId];
    if (artifact.effect.type === 'duration') {
      duration *= (1 + artifact.effect.value);
    }
  }

  return Math.floor(duration);
}

export function formatExpeditionTime(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// All expedition IDs for iteration
export const ALL_EXPEDITION_IDS: ExpeditionId[] = [
  'cloudScouting',
  'stormChasing',
  'ancientRuins',
  'deepSkyDive',
  'tradeRoute',
];

// All artifact IDs for iteration
export const ALL_ARTIFACT_IDS: ArtifactId[] = [
  'skyCompass',
  'ancientMap',
  'explorersCharm',
  'stormGlass',
];
