// Trading system configuration for V0.8
import { ResourceType, ExchangeRate, Merchant, MerchantDeal } from '../types';

// Base exchange rates (wisps are the base currency)
// Rate means: 1 'from' = 'rate' 'to'
export const BASE_EXCHANGE_RATES: ExchangeRate[] = [
  // Wisps to other resources
  { from: 'cloudWisps', to: 'freshWater', rate: 0.4, baseRate: 0.4 },
  { from: 'cloudWisps', to: 'skyOre', rate: 0.3, baseRate: 0.3 },
  { from: 'cloudWisps', to: 'cloudCotton', rate: 0.35, baseRate: 0.35 },
  { from: 'cloudWisps', to: 'skyBerries', rate: 0.3, baseRate: 0.3 },

  // Other resources to wisps
  { from: 'freshWater', to: 'cloudWisps', rate: 2.0, baseRate: 2.0 },
  { from: 'skyOre', to: 'cloudWisps', rate: 2.5, baseRate: 2.5 },
  { from: 'cloudCotton', to: 'cloudWisps', rate: 2.2, baseRate: 2.2 },
  { from: 'skyBerries', to: 'cloudWisps', rate: 2.5, baseRate: 2.5 },

  // Processed goods (worth more)
  { from: 'metalIngots', to: 'cloudWisps', rate: 5.0, baseRate: 5.0 },
  { from: 'cloth', to: 'cloudWisps', rate: 4.5, baseRate: 4.5 },
  { from: 'cloudWisps', to: 'metalIngots', rate: 0.15, baseRate: 0.15 },
  { from: 'cloudWisps', to: 'cloth', rate: 0.18, baseRate: 0.18 },

  // Cross-resource trades
  { from: 'freshWater', to: 'skyOre', rate: 0.8, baseRate: 0.8 },
  { from: 'skyOre', to: 'freshWater', rate: 1.1, baseRate: 1.1 },
  { from: 'skyBerries', to: 'freshWater', rate: 0.9, baseRate: 0.9 },
  { from: 'metalIngots', to: 'cloth', rate: 1.1, baseRate: 1.1 },
  { from: 'cloth', to: 'metalIngots', rate: 0.85, baseRate: 0.85 },
];

// Resource display info
export const RESOURCE_INFO: Record<ResourceType, { name: string; icon: string }> = {
  cloudWisps: { name: 'Wisps', icon: '\u2601\uFE0F' },
  freshWater: { name: 'Water', icon: '\uD83D\uDCA7' },
  skyOre: { name: 'Ore', icon: '\uD83E\uDEA8' },
  metalIngots: { name: 'Ingots', icon: '\uD83D\uDD29' },
  cloudCotton: { name: 'Cotton', icon: '\uD83C\uDF38' },
  cloth: { name: 'Cloth', icon: '\uD83E\uDDF5' },
  skyBerries: { name: 'Berries', icon: '\uD83E\uDED0' },
};

// Merchant templates
interface MerchantTemplate {
  id: string;
  name: string;
  icon: string;
  description: string;
  dealTemplates: {
    from: ResourceType;
    to: ResourceType;
    fromAmount: number;
    toAmount: number;
    maxTrades: number;
  }[];
}

const MERCHANT_TEMPLATES: MerchantTemplate[] = [
  {
    id: 'water_merchant',
    name: 'Rain Collector',
    icon: '\uD83D\uDCA7',
    description: 'Specializes in water trades',
    dealTemplates: [
      { from: 'cloudWisps', to: 'freshWater', fromAmount: 10, toAmount: 8, maxTrades: 5 },
      { from: 'freshWater', to: 'cloudWisps', fromAmount: 5, toAmount: 15, maxTrades: 3 },
    ],
  },
  {
    id: 'ore_merchant',
    name: 'Sky Miner',
    icon: '\u26CF\uFE0F',
    description: 'Deals in ore and metals',
    dealTemplates: [
      { from: 'cloudWisps', to: 'skyOre', fromAmount: 15, toAmount: 8, maxTrades: 4 },
      { from: 'skyOre', to: 'metalIngots', fromAmount: 3, toAmount: 2, maxTrades: 5 },
    ],
  },
  {
    id: 'textile_merchant',
    name: 'Cloud Weaver',
    icon: '\uD83E\uDDF5',
    description: 'Expert in textiles',
    dealTemplates: [
      { from: 'cloudWisps', to: 'cloudCotton', fromAmount: 12, toAmount: 7, maxTrades: 4 },
      { from: 'cloudCotton', to: 'cloth', fromAmount: 3, toAmount: 2, maxTrades: 5 },
    ],
  },
  {
    id: 'food_merchant',
    name: 'Berry Trader',
    icon: '\uD83E\uDED0',
    description: 'Sells fresh sky berries',
    dealTemplates: [
      { from: 'cloudWisps', to: 'skyBerries', fromAmount: 8, toAmount: 5, maxTrades: 6 },
      { from: 'skyBerries', to: 'freshWater', fromAmount: 5, toAmount: 6, maxTrades: 4 },
    ],
  },
  {
    id: 'luxury_merchant',
    name: 'Sky Baron',
    icon: '\uD83D\uDC8E',
    description: 'Trades in refined goods',
    dealTemplates: [
      { from: 'metalIngots', to: 'cloudWisps', fromAmount: 5, toAmount: 30, maxTrades: 3 },
      { from: 'cloth', to: 'cloudWisps', fromAmount: 5, toAmount: 28, maxTrades: 3 },
    ],
  },
  {
    id: 'bulk_merchant',
    name: 'Bulk Trader',
    icon: '\uD83D\uDCE6',
    description: 'Offers large quantity deals',
    dealTemplates: [
      { from: 'cloudWisps', to: 'freshWater', fromAmount: 50, toAmount: 35, maxTrades: 2 },
      { from: 'cloudWisps', to: 'skyOre', fromAmount: 50, toAmount: 25, maxTrades: 2 },
      { from: 'cloudWisps', to: 'cloudCotton', fromAmount: 50, toAmount: 30, maxTrades: 2 },
    ],
  },
];

// How often merchants appear (ms)
export const MERCHANT_SPAWN_INTERVAL = 300000; // 5 minutes
export const MERCHANT_DURATION = 180000; // 3 minutes

// How often rates fluctuate (ms)
export const RATE_FLUCTUATION_INTERVAL = 120000; // 2 minutes
export const RATE_FLUCTUATION_RANGE = 0.2; // +/- 20%

// Generate a random merchant
export function generateMerchant(): Merchant {
  const template = MERCHANT_TEMPLATES[Math.floor(Math.random() * MERCHANT_TEMPLATES.length)];
  const now = Date.now();

  const deals: MerchantDeal[] = template.dealTemplates.map((dt, index) => ({
    id: `${template.id}_deal_${index}_${now}`,
    from: dt.from,
    to: dt.to,
    fromAmount: dt.fromAmount,
    toAmount: dt.toAmount,
    maxTrades: dt.maxTrades,
    tradesUsed: 0,
  }));

  return {
    id: `${template.id}_${now}`,
    name: template.name,
    icon: template.icon,
    description: template.description,
    deals,
    expiresAt: now + MERCHANT_DURATION,
  };
}

// Get exchange rate between two resources
export function getExchangeRate(from: ResourceType, to: ResourceType): ExchangeRate | undefined {
  return BASE_EXCHANGE_RATES.find(r => r.from === from && r.to === to);
}

// Calculate fluctuated rate
export function getFluctuatedRate(
  baseRate: number,
  fromFluctuation: number,
  toFluctuation: number
): number {
  // Selling resource: higher fluctuation = worse rate for seller
  // Buying resource: higher fluctuation = better rate for buyer
  return baseRate * (toFluctuation / fromFluctuation);
}

// Generate random rate fluctuations
export function generateRateFluctuations(): Record<ResourceType, number> {
  const resources: ResourceType[] = [
    'cloudWisps', 'freshWater', 'skyOre', 'metalIngots',
    'cloudCotton', 'cloth', 'skyBerries'
  ];

  const fluctuations: Record<string, number> = {};
  for (const resource of resources) {
    const variation = (Math.random() * 2 - 1) * RATE_FLUCTUATION_RANGE;
    fluctuations[resource] = 1 + variation;
  }

  return fluctuations as Record<ResourceType, number>;
}

// Format rate for display
export function formatRate(rate: number): string {
  if (rate >= 1) {
    return rate.toFixed(1);
  }
  return rate.toFixed(2);
}

// Check if merchant should spawn
export function shouldSpawnMerchant(lastMerchantTime: number, currentMerchant: Merchant | null): boolean {
  const now = Date.now();

  // Don't spawn if current merchant is still active
  if (currentMerchant && now < currentMerchant.expiresAt) {
    return false;
  }

  // Spawn if enough time has passed
  return now - lastMerchantTime >= MERCHANT_SPAWN_INTERVAL;
}

// Check if rates should update
export function shouldUpdateRates(lastRateUpdate: number): boolean {
  return Date.now() - lastRateUpdate >= RATE_FLUCTUATION_INTERVAL;
}
