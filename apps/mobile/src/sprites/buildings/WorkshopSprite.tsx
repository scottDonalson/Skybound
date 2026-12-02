import React from 'react';
import { G, Path, Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Crafting workshop with tools
export const WorkshopSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const buildingHeight = 20 + (level * 2);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`workshop-wall-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#78909C" />
          <Stop offset="50%" stopColor="#90A4AE" />
          <Stop offset="100%" stopColor="#78909C" />
        </LinearGradient>
      </Defs>

      {/* Main building - left face */}
      <Path
        d={`M -12 0 L -12 -${buildingHeight} L 0 -${buildingHeight + 4} L 0 -4 Z`}
        fill={`url(#workshop-wall-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#546E7A'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Main building - right face */}
      <Path
        d={`M 12 0 L 12 -${buildingHeight} L 0 -${buildingHeight + 4} L 0 -4 Z`}
        fill="#607D8B"
        stroke={selected ? '#5DADE2' : '#546E7A'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Slanted roof */}
      <Path
        d={`M -14 -${buildingHeight} L 0 -${buildingHeight + 10} L 14 -${buildingHeight} Z`}
        fill="#455A64"
        stroke="#37474F"
        strokeWidth={1}
      />

      {/* Window */}
      <Rect
        x={-8}
        y={-buildingHeight + 4}
        width={6}
        height={6}
        fill="#FFF59D"
        stroke="#546E7A"
        strokeWidth={0.5}
      />

      {/* Gear/cog decoration */}
      <G transform={`translate(8, -${buildingHeight - 6})`}>
        <Circle cx={0} cy={0} r={5} fill="#FFB300" stroke="#F57C00" strokeWidth={1} />
        {Array.from({ length: 6 }).map((_, i) => (
          <Rect
            key={i}
            x={-1}
            y={-7}
            width={2}
            height={4}
            fill="#FFB300"
            transform={`rotate(${i * 60})`}
          />
        ))}
        <Circle cx={0} cy={0} r={2} fill="#455A64" />
      </G>

      {/* Anvil */}
      <Path
        d="M -6 -2 L -8 -6 L 8 -6 L 6 -2 Z"
        fill="#37474F"
      />

      {/* Sparks when producing */}
      {isProducing && (
        <G>
          <Circle cx={-4} cy={-8} r={1} fill="#FFEB3B" />
          <Circle cx={0} cy={-10} r={1} fill="#FFC107" />
          <Circle cx={3} cy={-7} r={1} fill="#FFEB3B" />
        </G>
      )}

      {/* Tool rack on side */}
      {level >= 2 && (
        <G>
          <Path d="M 10 -12 L 14 -10 L 14 -4 L 10 -6 Z" fill="#5D4037" />
          <Path d="M 11 -10 L 11 -6" stroke="#90A4AE" strokeWidth={1} />
          <Path d="M 13 -9 L 13 -5" stroke="#90A4AE" strokeWidth={1} />
        </G>
      )}

      {/* Selection glow */}
      {selected && (
        <Path
          d="M -14 1 L 0 8 L 14 1 L 0 -6 Z"
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default WorkshopSprite;
