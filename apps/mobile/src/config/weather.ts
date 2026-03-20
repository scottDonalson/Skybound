// Weather system configuration for V0.5
import {
  WeatherType,
  WeatherDefinition,
  EventType,
  GameEventDefinition,
} from '../types/weather';

export const WEATHER_DEFINITIONS: Record<WeatherType, WeatherDefinition> = {
  sunny: {
    type: 'sunny',
    name: 'Sunny',
    icon: '\u2600\uFE0F', // ☀️
    description: 'Clear skies boost wisp collection',
    effects: [
      { buildingType: 'wispCollector', multiplier: 1.2 },
    ],
    minDurationMs: 180000,  // 3 min
    maxDurationMs: 300000,  // 5 min
    transitionWeights: { cloudy: 3, rainy: 2, windy: 2 },
  },
  rainy: {
    type: 'rainy',
    name: 'Rainy',
    icon: '\uD83C\uDF27\uFE0F', // 🌧️
    description: 'Rain boosts water and farms',
    effects: [
      { buildingType: 'condenser', multiplier: 1.3 },
      { buildingType: 'farm', multiplier: 1.2 },
      { buildingType: 'wispCollector', multiplier: 0.9 },
    ],
    minDurationMs: 120000,  // 2 min
    maxDurationMs: 240000,  // 4 min
    transitionWeights: { cloudy: 3, stormy: 2, sunny: 1 },
  },
  windy: {
    type: 'windy',
    name: 'Windy',
    icon: '\uD83D\uDCA8', // 💨
    description: 'Wind boosts wisps but hinders farms',
    effects: [
      { buildingType: 'wispCollector', multiplier: 1.3 },
      { buildingType: 'farm', multiplier: 0.8 },
    ],
    minDurationMs: 120000,  // 2 min
    maxDurationMs: 180000,  // 3 min
    transitionWeights: { sunny: 3, cloudy: 2, stormy: 1 },
  },
  cloudy: {
    type: 'cloudy',
    name: 'Cloudy',
    icon: '\u2601\uFE0F', // ☁️
    description: 'Overcast skies - no bonuses',
    effects: [],
    minDurationMs: 180000,  // 3 min
    maxDurationMs: 240000,  // 4 min
    transitionWeights: { sunny: 3, rainy: 3, windy: 2 },
  },
  stormy: {
    type: 'stormy',
    name: 'Stormy',
    icon: '\u26C8\uFE0F', // ⛈️
    description: 'Storms boost condensers but slow everything else',
    effects: [
      { buildingType: 'condenser', multiplier: 1.5 },
      { buildingType: 'wispCollector', multiplier: 0.7 },
      { buildingType: 'dwelling', multiplier: 0.7 },
      { buildingType: 'oreCollector', multiplier: 0.7 },
      { buildingType: 'smelter', multiplier: 0.7 },
      { buildingType: 'cottonField', multiplier: 0.7 },
      { buildingType: 'loom', multiplier: 0.7 },
      { buildingType: 'farm', multiplier: 0.7 },
    ],
    minDurationMs: 60000,   // 1 min
    maxDurationMs: 120000,  // 2 min
    transitionWeights: { rainy: 4, cloudy: 2 },
  },
};

// How often to check weather changes (ms)
export const WEATHER_CHECK_INTERVAL = 10000; // Check every 10 seconds

// Random events configuration
export const RANDOM_EVENTS: Record<EventType, GameEventDefinition> = {
  wispSwarm: {
    type: 'wispSwarm',
    name: 'Wisp Swarm',
    icon: '\u2728', // ✨
    description: 'A swarm of wisps appears!',
    effect: { buildingType: 'wispCollector', multiplier: 2.0 }, // +100%
    durationMs: 30000, // 30 seconds
    chance: 0.05, // 5%
  },
  rainbow: {
    type: 'rainbow',
    name: 'Rainbow',
    icon: '\uD83C\uDF08', // 🌈
    description: 'A beautiful rainbow boosts all production!',
    effect: { buildingType: 'all', multiplier: 1.5 }, // +50%
    durationMs: 20000, // 20 seconds
    chance: 0.03, // 3%
  },
  calmSkies: {
    type: 'calmSkies',
    name: 'Calm Skies',
    icon: '\uD83C\uDF24\uFE0F', // 🌤️
    description: 'Peaceful skies make citizens happier',
    effect: { buildingType: 'dwelling', multiplier: 1.25 }, // +25%
    durationMs: 60000, // 60 seconds
    chance: 0.10, // 10%
  },
};

// Event check interval (once per second during game tick)
export const EVENT_CHECK_CHANCE = 0.001; // 0.1% per tick = roughly 1 event every 15-20 minutes

// Helper function to pick next weather based on transition weights
export function pickNextWeather(currentWeather: WeatherType): WeatherType {
  const weights = WEATHER_DEFINITIONS[currentWeather].transitionWeights;
  const entries = Object.entries(weights) as [WeatherType, number][];

  if (entries.length === 0) {
    // Fallback to cloudy if no transitions defined
    return 'cloudy';
  }

  const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let random = Math.random() * totalWeight;

  for (const [weather, weight] of entries) {
    random -= weight;
    if (random <= 0) {
      return weather;
    }
  }

  return entries[0][0]; // Fallback to first option
}

// Helper function to get random duration for weather
export function getWeatherDuration(weatherType: WeatherType): number {
  const def = WEATHER_DEFINITIONS[weatherType];
  return def.minDurationMs + Math.random() * (def.maxDurationMs - def.minDurationMs);
}

// Helper function to format remaining time
export function formatTimeRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// Get effect description for UI
export function getWeatherEffectText(weatherType: WeatherType): string {
  const def = WEATHER_DEFINITIONS[weatherType];
  if (def.effects.length === 0) {
    return 'No effects';
  }

  const positiveEffects = def.effects.filter(e => e.multiplier > 1);
  const negativeEffects = def.effects.filter(e => e.multiplier < 1);

  const parts: string[] = [];

  // Show first positive effect prominently
  if (positiveEffects.length > 0) {
    const effect = positiveEffects[0];
    const percent = Math.round((effect.multiplier - 1) * 100);
    const name = getBuildingShortName(effect.buildingType);
    parts.push(`${name} +${percent}%`);
  }

  // If there are negative effects, note that
  if (negativeEffects.length > 0) {
    const effect = negativeEffects[0];
    const percent = Math.round((1 - effect.multiplier) * 100);
    const name = getBuildingShortName(effect.buildingType);
    parts.push(`${name} -${percent}%`);
  }

  return parts.join(', ');
}

function getBuildingShortName(buildingType: string): string {
  switch (buildingType) {
    case 'wispCollector': return 'Wisps';
    case 'condenser': return 'Water';
    case 'dwelling': return 'Citizens';
    case 'farm': return 'Farms';
    case 'oreCollector': return 'Ore';
    case 'smelter': return 'Smelting';
    case 'cottonField': return 'Cotton';
    case 'loom': return 'Cloth';
    case 'all': return 'All';
    default: return buildingType;
  }
}
