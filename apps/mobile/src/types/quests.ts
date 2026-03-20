// Quest system types for V0.7

export type QuestType = 'daily' | 'weekly';

export type QuestObjectiveType =
  | 'collectResource'      // Collect X of a resource
  | 'buildBuildings'       // Build X buildings (any type)
  | 'buildSpecific'        // Build X of a specific building type
  | 'mergeBuildings'       // Merge X times
  | 'reachCitizens'        // Have X citizens
  | 'experienceWeather'    // Experience X weather changes
  | 'completeResearch'     // Complete X researches
  | 'earnKnowledge'        // Earn X knowledge points
  | 'completeDailyQuests'; // Complete X daily quests (for weekly)

export interface QuestObjective {
  type: QuestObjectiveType;
  target: number;
  resourceType?: string;    // For collectResource
  buildingType?: string;    // For buildSpecific
}

export interface QuestDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  type: QuestType;
  objective: QuestObjective;
  reward: QuestReward;
}

export interface QuestReward {
  type: 'wisps' | 'essence' | 'knowledge';
  amount: number;
}

export interface ActiveQuest {
  definitionId: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface QuestState {
  dailyQuests: ActiveQuest[];
  weeklyQuests: ActiveQuest[];
  lastDailyReset: number;   // Timestamp of last daily reset
  lastWeeklyReset: number;  // Timestamp of last weekly reset
  totalDailyCompleted: number;
  totalWeeklyCompleted: number;
  dailyCompletedThisWeek: number; // For weekly quest tracking
}

export const DEFAULT_QUEST_STATE: QuestState = {
  dailyQuests: [],
  weeklyQuests: [],
  lastDailyReset: 0,
  lastWeeklyReset: 0,
  totalDailyCompleted: 0,
  totalWeeklyCompleted: 0,
  dailyCompletedThisWeek: 0,
};

// Number of daily quests to assign each day
export const DAILY_QUEST_COUNT = 3;

// Number of weekly quests to assign each week
export const WEEKLY_QUEST_COUNT = 2;
