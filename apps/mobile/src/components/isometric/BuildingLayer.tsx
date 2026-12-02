import React, { useMemo } from 'react';
import { G } from 'react-native-svg';
import { Building, Position } from '../../types';
import { sortByDepth, getDepthOrder } from '../../utils/isometric';
import { IsometricTile } from './IsometricTile';

interface BuildingLayerProps {
  buildings: Building[];
  gridSize: number;
  selectedBuildingId?: string;
  canMergeWith?: (building: Building) => boolean;
  onTilePress?: (position: Position, building?: Building) => void;
  producingBuildingIds?: Set<string>;
}

interface TileData {
  position: Position;
  building?: Building;
}

export const BuildingLayer: React.FC<BuildingLayerProps> = ({
  buildings,
  gridSize,
  selectedBuildingId,
  canMergeWith,
  onTilePress,
  producingBuildingIds,
}) => {
  // Create a map of positions to buildings for quick lookup
  const buildingMap = useMemo(() => {
    const map = new Map<string, Building>();
    buildings.forEach(b => {
      map.set(`${b.position.x},${b.position.y}`, b);
    });
    return map;
  }, [buildings]);

  // Generate all tiles (buildings + empty) sorted by depth
  const sortedTiles = useMemo(() => {
    const tiles: TileData[] = [];

    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const key = `${x},${y}`;
        const building = buildingMap.get(key);
        tiles.push({
          position: { x, y },
          building,
        });
      }
    }

    // Sort by depth for proper isometric rendering (back to front)
    return tiles.sort((a, b) =>
      getDepthOrder(a.position.x, a.position.y) - getDepthOrder(b.position.x, b.position.y)
    );
  }, [buildingMap, gridSize]);

  return (
    <G>
      {sortedTiles.map(({ position, building }) => {
        const key = `tile-${position.x}-${position.y}`;
        const isSelected = building && building.id === selectedBuildingId;
        const canMerge = building && canMergeWith ? canMergeWith(building) : false;
        const isProducing = building && producingBuildingIds?.has(building.id);

        return (
          <IsometricTile
            key={key}
            x={position.x}
            y={position.y}
            building={building}
            onPress={() => onTilePress?.(position, building)}
            selected={isSelected}
            canMerge={canMerge}
            isProducing={isProducing}
          />
        );
      })}
    </G>
  );
};

export default BuildingLayer;
