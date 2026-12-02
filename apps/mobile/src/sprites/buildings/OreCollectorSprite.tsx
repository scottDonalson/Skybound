import React from 'react';
import { G, Path, Rect, Circle, Polygon, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Mining structure for ore collection
export const OreCollectorSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const frameHeight = 28 + (level * 4);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`ore-frame-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#795548" />
          <Stop offset="100%" stopColor="#4E342E" />
        </LinearGradient>
      </Defs>

      {/* Mining frame - A-frame structure */}
      <Path
        d={`M -14 0 L -10 -${frameHeight} L 0 -${frameHeight + 6} L 10 -${frameHeight} L 14 0 Z`}
        fill="none"
        stroke={`url(#ore-frame-${x}-${y})`}
        strokeWidth={4}
      />

      {/* Cross beams */}
      <Path
        d={`M -12 -${frameHeight / 3} L 12 -${frameHeight / 3}`}
        stroke="#5D4037"
        strokeWidth={3}
      />
      <Path
        d={`M -10 -${frameHeight * 2 / 3} L 10 -${frameHeight * 2 / 3}`}
        stroke="#5D4037"
        strokeWidth={2}
      />

      {/* Pulley wheel at top */}
      <Circle
        cx={0}
        cy={-frameHeight - 2}
        r={4}
        fill="#78909C"
        stroke="#546E7A"
        strokeWidth={1}
      />
      <Circle cx={0} cy={-frameHeight - 2} r={1.5} fill="#37474F" />

      {/* Rope */}
      <Path
        d={`M 0 -${frameHeight - 2} L 0 -6`}
        stroke="#8D6E63"
        strokeWidth={1.5}
        strokeDasharray="2,2"
      />

      {/* Ore bucket */}
      <Path
        d={`M -5 -8 L -6 -4 L 6 -4 L 5 -8 Z`}
        fill="#607D8B"
        stroke="#455A64"
        strokeWidth={1}
      />

      {/* Ore pieces in bucket */}
      {isProducing && (
        <G>
          <Polygon points="-3,-6 -1,-8 1,-5" fill="#9E9E9E" />
          <Polygon points="1,-7 4,-8 3,-5" fill="#757575" />
          <Circle cx={0} cy={-6} r={1.5} fill="#BDBDBD" />
        </G>
      )}

      {/* Ore pile at base */}
      {level >= 2 && (
        <G>
          <Polygon points="-10,-2 -6,2 -2,-1" fill="#757575" />
          <Polygon points="-8,0 -4,3 0,1" fill="#9E9E9E" />
        </G>
      )}

      {/* Mine entrance */}
      <Path
        d="M -8 0 L -8 4 L 8 4 L 8 0"
        fill="#1A1A1A"
        stroke="#4E342E"
        strokeWidth={2}
      />

      {/* Selection glow */}
      {selected && (
        <Path
          d="M -16 1 L 0 8 L 16 1 L 0 -6 Z"
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default OreCollectorSprite;
