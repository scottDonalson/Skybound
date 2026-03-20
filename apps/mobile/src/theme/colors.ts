// Skybound Theme Colors
// Inspired by: Bioshock Infinite meets Studio Ghibli
// Warm, inviting palette with sky/cloud themes

export interface ThemeColors {
  // Sky backgrounds
  skyLight: string;
  skyMedium: string;
  skyDark: string;
  skyNight: string;

  // Cloud colors
  cloudWhite: string;
  cloudSoft: string;
  cloudShadow: string;

  // Wood/Brass (floating island structures)
  woodLight: string;
  woodMedium: string;
  woodDark: string;
  brass: string;
  brassHighlight: string;

  // Accent colors
  primary: string;      // Sky blue
  secondary: string;    // Warm amber
  accent: string;       // Coral/sunset

  // Resources
  wisp: string;         // Cloud wisp color
  water: string;        // Fresh water color
  citizen: string;      // Citizen indicator

  // Text
  textPrimary: string;
  textSecondary: string;
  textOnDark: string;
  textOnLight: string;

  // UI
  surface: string;
  surfaceElevated: string;
  border: string;
  borderActive: string;

  // Status
  success: string;
  warning: string;
  error: string;
  inactive: string;
}

export const colors: ThemeColors = {
  // Sky backgrounds (dawn to dusk gradient potential)
  skyLight: '#87CEEB',     // Light sky blue
  skyMedium: '#6BB3D9',    // Medium sky
  skyDark: '#4A90B8',      // Deeper sky
  skyNight: '#2C3E50',     // Night sky

  // Cloud colors
  cloudWhite: '#FFFFFF',
  cloudSoft: '#F8F9FA',
  cloudShadow: '#E9ECEF',

  // Wood/Brass (floating structures)
  woodLight: '#DEB887',    // Burlywood
  woodMedium: '#B8860B',   // Dark goldenrod
  woodDark: '#8B7355',     // Rosy brown
  brass: '#CD9B1D',        // Brass
  brassHighlight: '#DAA520', // Goldenrod

  // Accent colors
  primary: '#5DADE2',      // Sky blue accent
  secondary: '#F5B041',    // Warm amber
  accent: '#E67E5A',       // Coral sunset

  // Resources
  wisp: '#E8F4F8',         // Ethereal white-blue
  water: '#5DADE2',        // Fresh blue
  citizen: '#F39C12',      // Warm citizen color

  // Text
  textPrimary: '#2C3E50',
  textSecondary: '#7F8C8D',
  textOnDark: '#FFFFFF',
  textOnLight: '#2C3E50',

  // UI
  surface: '#FDFEFE',
  surfaceElevated: '#FFFFFF',
  border: '#D5D8DC',
  borderActive: '#5DADE2',

  // Status
  success: '#27AE60',
  warning: '#F39C12',
  error: '#E74C3C',
  inactive: '#BDC3C7',
};

// Building-specific colors
export const buildingColors: Record<string, string> = {
  wispCollector: '#E8F4F8',  // Ethereal wisp color
  condenser: '#5DADE2',      // Water blue
  dwelling: '#F5B041',       // Warm amber
  storage: '#B8860B',        // Wood/storage brown
  workshop: '#95A5A6',       // Metal gray (placeholder)
  empty: '#ECF0F1',          // Empty cell
  // V0.2 new buildings
  oreCollector: '#8E8E8E',   // Stone gray
  smelter: '#FF6B35',        // Molten orange
  cottonField: '#FFFACD',    // Cream/cotton white
  loom: '#DDA0DD',           // Plum/fabric purple
  airshipDock: '#CD853F',    // Peru/wood brown
  // V0.4 new buildings
  farm: '#90EE90',           // Light green for farm/garden
  // V0.6 new buildings
  observatory: '#4B0082',    // Indigo for observatory/research
  // V0.8 new buildings
  tradingPost: '#8BC34A',    // Green for trading/commerce
};

// Resource-specific colors for V0.4
export const resourceColors: Record<string, string> = {
  cloudWisps: '#E8F4F8',
  freshWater: '#5DADE2',
  skyOre: '#8E8E8E',
  metalIngots: '#C0C0C0',
  cloudCotton: '#FFFACD',
  cloth: '#DDA0DD',
  skyBerries: '#8B5CF6',  // Purple for berries
};

// Level colors for building upgrades
export const levelColors: Record<number, string> = {
  1: '#85C1E9',   // Light blue
  2: '#5DADE2',   // Medium blue
  3: '#3498DB',   // Deeper blue
  4: '#2E86C1',   // Rich blue with gold trim
};
