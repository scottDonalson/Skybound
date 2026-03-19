import { Building } from '../types';
import { MAX_BUILDING_LEVEL } from '../config/constants';

/**
 * Check if two buildings can be merged
 */
export const canMerge = (source: Building, target: Building): boolean => {
  // Must be same type
  if (source.type !== target.type) return false;

  // Must be same level
  if (source.level !== target.level) return false;

  // Must not be at max level
  if (source.level >= MAX_BUILDING_LEVEL) return false;

  // Must be different buildings
  if (source.id === target.id) return false;

  return true;
};

/**
 * Find all valid merge targets for a building
 */
export const findMergeTargets = (
  source: Building,
  buildings: Building[]
): Building[] => {
  return buildings.filter(b => canMerge(source, b));
};

/**
 * Calculate the result of a merge
 */
export const getMergeResult = (source: Building, target: Building): Building | null => {
  if (!canMerge(source, target)) return null;

  return {
    ...target,
    level: target.level + 1,
  };
};

/**
 * Calculate merged building production multiplier
 */
export const getLevelMultiplier = (level: number): number => {
  // 1.0 → 1.5 → 2.25 → 3.5
  const multipliers: Record<number, number> = {
    1: 1.0,
    2: 1.5,
    3: 2.25,
    4: 3.5,
  };
  return multipliers[level] || 1.0;
};

/**
 * Get the improvement text for upgrading to next level
 */
export const getUpgradeImprovement = (currentLevel: number): string => {
  const current = getLevelMultiplier(currentLevel);
  const next = getLevelMultiplier(currentLevel + 1);
  const improvement = Math.round(((next - current) / current) * 100);
  return `+${improvement}%`;
};
