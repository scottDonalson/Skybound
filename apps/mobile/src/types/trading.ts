// Trading system types for V0.8
import { ResourceType } from './index';

export interface ExchangeRate {
  from: ResourceType;
  to: ResourceType;
  rate: number; // How many 'to' you get for 1 'from'
  baseRate: number; // Original rate before fluctuation
}

export interface MerchantDeal {
  id: string;
  from: ResourceType;
  to: ResourceType;
  fromAmount: number;
  toAmount: number;
  maxTrades: number; // How many times this deal can be used
  tradesUsed: number;
}

export interface Merchant {
  id: string;
  name: string;
  icon: string;
  description: string;
  deals: MerchantDeal[];
  expiresAt: number; // Timestamp when merchant leaves
}

export interface TradingState {
  hasTradingPost: boolean;
  currentMerchant: Merchant | null;
  lastMerchantTime: number;
  totalTradesCompleted: number;
  totalResourcesTraded: number;
  rateFluctuation: Record<ResourceType, number>; // Multiplier for current rates
  lastRateUpdate: number;
}

export const DEFAULT_TRADING_STATE: TradingState = {
  hasTradingPost: false,
  currentMerchant: null,
  lastMerchantTime: 0,
  totalTradesCompleted: 0,
  totalResourcesTraded: 0,
  rateFluctuation: {
    cloudWisps: 1.0,
    freshWater: 1.0,
    skyOre: 1.0,
    metalIngots: 1.0,
    cloudCotton: 1.0,
    cloth: 1.0,
    skyBerries: 1.0,
  },
  lastRateUpdate: 0,
};
