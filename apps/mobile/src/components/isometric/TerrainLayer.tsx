import React, { useMemo } from 'react';
import { G } from 'react-native-svg';
import { GrassTile, WaterTile, ShoreTile } from '../../sprites/terrain';
import { ShoreDirection } from '../../utils/isometric';

interface TerrainLayerProps {
  gridSize: number;
  islandPadding?: number;  // Tiles of water around island
}

type TileType = 'water' | 'shore' | 'grass';

interface TerrainTile {
  x: number;
  y: number;
  type: TileType;
  shoreEdges?: ShoreDirection[];
}

// Generate island terrain with water surrounding
function generateIslandTerrain(gridSize: number, padding: number): TerrainTile[] {
  const tiles: TerrainTile[] = [];
  const totalSize = gridSize + padding * 2;

  // Create a map of which cells are land (buildable area)
  const isLand = (x: number, y: number): boolean => {
    return x >= padding && x < gridSize + padding && y >= padding && y < gridSize + padding;
  };

  // Check if a cell is within bounds
  const inBounds = (x: number, y: number): boolean => {
    return x >= 0 && x < totalSize && y >= 0 && y < totalSize;
  };

  // Get shore edges for a land tile
  const getShoreEdges = (x: number, y: number): ShoreDirection[] => {
    const edges: ShoreDirection[] = [];

    // Check all 8 directions for water
    const directions: Array<{ dx: number; dy: number; dir: ShoreDirection }> = [
      { dx: 0, dy: -1, dir: 'n' },
      { dx: 1, dy: -1, dir: 'ne' },
      { dx: 1, dy: 0, dir: 'e' },
      { dx: 1, dy: 1, dir: 'se' },
      { dx: 0, dy: 1, dir: 's' },
      { dx: -1, dy: 1, dir: 'sw' },
      { dx: -1, dy: 0, dir: 'w' },
      { dx: -1, dy: -1, dir: 'nw' },
    ];

    for (const { dx, dy, dir } of directions) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny) || !isLand(nx, ny)) {
        edges.push(dir);
      }
    }

    return edges;
  };

  // Generate tiles in depth order (for proper isometric rendering)
  for (let y = 0; y < totalSize; y++) {
    for (let x = 0; x < totalSize; x++) {
      if (isLand(x, y)) {
        const shoreEdges = getShoreEdges(x, y);
        if (shoreEdges.length > 0) {
          // Shore tile (edge of island)
          tiles.push({
            x: x - padding,  // Convert back to grid coordinates
            y: y - padding,
            type: 'shore',
            shoreEdges,
          });
        } else {
          // Interior grass tile
          tiles.push({
            x: x - padding,
            y: y - padding,
            type: 'grass',
          });
        }
      }
      // Note: We skip water tiles in the padding area for performance
      // They would just be ocean around the island
    }
  }

  return tiles;
}

export const TerrainLayer: React.FC<TerrainLayerProps> = ({
  gridSize,
  islandPadding = 1,
}) => {
  const terrainTiles = useMemo(() =>
    generateIslandTerrain(gridSize, islandPadding),
    [gridSize, islandPadding]
  );

  return (
    <G>
      {terrainTiles.map((tile, index) => {
        switch (tile.type) {
          case 'shore':
            return (
              <ShoreTile
                key={`shore-${tile.x}-${tile.y}`}
                x={tile.x}
                y={tile.y}
                edges={tile.shoreEdges || []}
              />
            );
          case 'grass':
            return (
              <GrassTile
                key={`grass-${tile.x}-${tile.y}`}
                x={tile.x}
                y={tile.y}
              />
            );
          case 'water':
            return (
              <WaterTile
                key={`water-${tile.x}-${tile.y}`}
                x={tile.x}
                y={tile.y}
              />
            );
          default:
            return null;
        }
      })}
    </G>
  );
};

export default TerrainLayer;
