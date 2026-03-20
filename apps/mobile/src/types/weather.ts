// Weather system types for V0.5
import { BuildingType } from './index';

export type WeatherType = 'sunny' | 'rainy' | 'windy' | 'cloudy' | 'stormy';

export interface WeatherEffect {
  buildingType: BuildingType | 'all';
  multiplier: number; // 1.2 = +20%, 0.8 = -20%
}

export interface WeatherDefinition {
  type: WeatherType;
  name: string;
  icon: string;
  description: string;
  effects: WeatherEffect[];
  minDurationMs: number;
  maxDurationMs: number;
  transitionWeights: Partial<Record<WeatherType, number>>; // Probability weights
}

export interface WeatherState {
  current: WeatherType;
  startTime: number;
  endTime: number;
  nextWeather: WeatherType;
}

export type EventType = 'wispSwarm' | 'rainbow' | 'calmSkies';

export interface GameEventDefinition {
  type: EventType;
  name: string;
  icon: string;
  description: string;
  effect: WeatherEffect;
  durationMs: number;
  chance: number; // Probability per check (0-1)
}

export interface GameEvent {
  type: EventType;
  name: string;
  icon: string;
  description: string;
  effect: WeatherEffect;
  durationMs: number;
  startTime: number;
}
