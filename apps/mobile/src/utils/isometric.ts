// Isometric coordinate conversion utilities
import { ISO_TILE_WIDTH, ISO_TILE_HEIGHT } from '../config/constants';

export interface GridPosition {
  x: number;
  y: number;
}

export interface ScreenPosition {
  x: number;
  y: number;
}

/**
 * Convert grid coordinates to isometric screen coordinates
 * Uses standard isometric projection: 2:1 ratio
 */
export function gridToScreen(gridX: number, gridY: number): ScreenPosition {
  return {
    x: (gridX - gridY) * (ISO_TILE_WIDTH / 2),
    y: (gridX + gridY) * (ISO_TILE_HEIGHT / 2),
  };
}

/**
 * Convert screen coordinates to grid coordinates
 * Inverse of gridToScreen
 */
export function screenToGrid(screenX: number, screenY: number): GridPosition {
  const gridX = (screenX / (ISO_TILE_WIDTH / 2) + screenY / (ISO_TILE_HEIGHT / 2)) / 2;
  const gridY = (screenY / (ISO_TILE_HEIGHT / 2) - screenX / (ISO_TILE_WIDTH / 2)) / 2;
  return {
    x: Math.floor(gridX),
    y: Math.floor(gridY),
  };
}

/**
 * Get the bounding box dimensions for an isometric grid
 */
export function getIsometricBounds(gridWidth: number, gridHeight: number): { width: number; height: number } {
  // The full isometric grid forms a diamond shape
  // Width spans from leftmost to rightmost tile
  // Height spans from topmost to bottommost tile
  const width = (gridWidth + gridHeight) * (ISO_TILE_WIDTH / 2);
  const height = (gridWidth + gridHeight) * (ISO_TILE_HEIGHT / 2);
  return { width, height };
}

/**
 * Get the offset needed to center the grid in a viewport
 */
export function getCenterOffset(gridSize: number, viewportWidth: number, viewportHeight: number): ScreenPosition {
  const bounds = getIsometricBounds(gridSize, gridSize);
  return {
    x: viewportWidth / 2,
    y: (viewportHeight - bounds.height) / 2 + ISO_TILE_HEIGHT / 2,
  };
}

/**
 * Calculate depth sort order for isometric rendering
 * Higher values should be rendered later (on top)
 */
export function getDepthOrder(gridX: number, gridY: number): number {
  return gridX + gridY;
}

/**
 * Sort positions by depth for proper isometric rendering
 */
export function sortByDepth<T extends { position: GridPosition }>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    getDepthOrder(a.position.x, a.position.y) - getDepthOrder(b.position.x, b.position.y)
  );
}

/**
 * Generate the SVG path for an isometric diamond tile
 */
export function getIsometricTilePath(): string {
  const halfW = ISO_TILE_WIDTH / 2;
  const halfH = ISO_TILE_HEIGHT / 2;
  // Diamond shape: top, right, bottom, left
  return `M 0 -${halfH} L ${halfW} 0 L 0 ${halfH} L -${halfW} 0 Z`;
}

/**
 * Generate shore tile edge paths for different directions
 */
export type ShoreDirection = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export function getShoreEdges(directions: ShoreDirection[]): string[] {
  const halfW = ISO_TILE_WIDTH / 2;
  const halfH = ISO_TILE_HEIGHT / 2;

  const edges: Record<ShoreDirection, string> = {
    n: `M -${halfW} 0 L 0 -${halfH}`,
    ne: `M 0 -${halfH}`,
    e: `M 0 -${halfH} L ${halfW} 0`,
    se: `M ${halfW} 0`,
    s: `M ${halfW} 0 L 0 ${halfH}`,
    sw: `M 0 ${halfH}`,
    w: `M 0 ${halfH} L -${halfW} 0`,
    nw: `M -${halfW} 0`,
  };

  return directions.map(d => edges[d]);
}
