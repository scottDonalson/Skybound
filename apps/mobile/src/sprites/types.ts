// Sprite type definitions for isometric graphics

import { ShoreDirection } from '../utils/isometric';

export interface SpriteProps {
  x: number;
  y: number;
  onPress?: () => void;
  selected?: boolean;
  level?: number;
}

export interface TerrainProps {
  x: number;
  y: number;
}

export interface ShoreTileProps extends TerrainProps {
  edges: ShoreDirection[];
}

export interface BuildingSpriteProps extends SpriteProps {
  isProducing?: boolean;
  canMerge?: boolean;
}
