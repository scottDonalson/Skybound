import React from 'react';
import { G, Path, Defs, LinearGradient, Stop, Ellipse } from 'react-native-svg';
import { TerrainProps } from '../types';
import { gridToScreen, getIsometricTilePath } from '../../utils/isometric';

export const WaterTile: React.FC<TerrainProps> = ({ x, y }) => {
  const screen = gridToScreen(x, y);
  const tilePath = getIsometricTilePath();
  const gradientId = `water-${x}-${y}`;

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`}>
      <Defs>
        <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#4FC3F7" />
          <Stop offset="50%" stopColor="#29B6F6" />
          <Stop offset="100%" stopColor="#0288D1" />
        </LinearGradient>
      </Defs>

      {/* Water surface */}
      <Path
        d={tilePath}
        fill={`url(#${gradientId})`}
        stroke="#0277BD"
        strokeWidth={1}
      />

      {/* Wave highlights */}
      <Ellipse
        cx={-8}
        cy={-2}
        rx={6}
        ry={2}
        fill="#81D4FA"
        opacity={0.5}
      />
      <Ellipse
        cx={8}
        cy={4}
        rx={5}
        ry={1.5}
        fill="#81D4FA"
        opacity={0.4}
      />
      <Ellipse
        cx={0}
        cy={-6}
        rx={4}
        ry={1}
        fill="#B3E5FC"
        opacity={0.3}
      />
    </G>
  );
};

export default WaterTile;
