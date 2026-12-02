import React from 'react';
import Svg, { G, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { Building, Position } from '../../types';
import { getIsometricBounds, getCenterOffset } from '../../utils/isometric';
import { ISO_TILE_WIDTH, ISO_TILE_HEIGHT } from '../../config/constants';
import { TerrainLayer } from './TerrainLayer';
import { BuildingLayer } from './BuildingLayer';

interface IsometricIslandProps {
  buildings: Building[];
  gridSize: number;
  width: number;
  height: number;
  selectedBuildingId?: string;
  canMergeWith?: (building: Building) => boolean;
  onTilePress?: (position: Position, building?: Building) => void;
  producingBuildingIds?: Set<string>;
}

export const IsometricIsland: React.FC<IsometricIslandProps> = ({
  buildings,
  gridSize,
  width,
  height,
  selectedBuildingId,
  canMergeWith,
  onTilePress,
  producingBuildingIds,
}) => {
  // Calculate bounds and centering
  const bounds = getIsometricBounds(gridSize, gridSize);
  const centerOffset = getCenterOffset(gridSize, width, height);

  // Add extra padding for buildings that extend above tiles
  const paddingTop = 60;
  const paddingBottom = 20;

  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <Defs>
        {/* Sky gradient background */}
        <LinearGradient id="sky-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#87CEEB" />
          <Stop offset="50%" stopColor="#B0E0F0" />
          <Stop offset="100%" stopColor="#E0F4FF" />
        </LinearGradient>
      </Defs>

      {/* Sky background */}
      <Rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill="url(#sky-gradient)"
      />

      {/* Main isometric content - centered and offset */}
      <G transform={`translate(${centerOffset.x}, ${centerOffset.y + paddingTop})`}>
        {/* Terrain layer (grass, shores) */}
        <TerrainLayer
          gridSize={gridSize}
          islandPadding={0}
        />

        {/* Building layer (depth-sorted) */}
        <BuildingLayer
          buildings={buildings}
          gridSize={gridSize}
          selectedBuildingId={selectedBuildingId}
          canMergeWith={canMergeWith}
          onTilePress={onTilePress}
          producingBuildingIds={producingBuildingIds}
        />
      </G>
    </Svg>
  );
};

export default IsometricIsland;
