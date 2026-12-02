import React from 'react';
import { G, Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { TerrainProps } from '../types';
import { gridToScreen, getIsometricTilePath } from '../../utils/isometric';
import { ISO_TILE_DEPTH } from '../../config/constants';

export const GrassTile: React.FC<TerrainProps> = ({ x, y }) => {
  const screen = gridToScreen(x, y);
  const tilePath = getIsometricTilePath();
  const gradientId = `grass-${x}-${y}`;

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`}>
      <Defs>
        <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#7CB342" />
          <Stop offset="50%" stopColor="#8BC34A" />
          <Stop offset="100%" stopColor="#689F38" />
        </LinearGradient>
      </Defs>

      {/* Top face - grass */}
      <Path
        d={tilePath}
        fill={`url(#${gradientId})`}
        stroke="#558B2F"
        strokeWidth={1}
      />

      {/* Grass texture details */}
      <Path
        d="M -8 -2 L -6 -6 M -4 0 L -2 -4 M 4 -2 L 6 -6 M 8 2 L 10 -2"
        stroke="#9CCC65"
        strokeWidth={1}
        strokeLinecap="round"
        opacity={0.6}
      />
    </G>
  );
};

export default GrassTile;
