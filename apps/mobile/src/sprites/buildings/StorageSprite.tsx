import React from 'react';
import { G, Path, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Warehouse for storing resources
export const StorageSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
}) => {
  const screen = gridToScreen(x, y);
  const buildingWidth = 14 + (level * 2);
  const buildingHeight = 18 + (level * 3);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`storage-wood-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#D7B98E" />
          <Stop offset="100%" stopColor="#8B7355" />
        </LinearGradient>
      </Defs>

      {/* Main building - left face */}
      <Path
        d={`M -${buildingWidth} 0 L -${buildingWidth} -${buildingHeight} L 0 -${buildingHeight + 4} L 0 -4 Z`}
        fill="#DEB887"
        stroke={selected ? '#5DADE2' : '#8B7355'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Main building - right face */}
      <Path
        d={`M ${buildingWidth} 0 L ${buildingWidth} -${buildingHeight} L 0 -${buildingHeight + 4} L 0 -4 Z`}
        fill={`url(#storage-wood-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#8B7355'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Roof */}
      <Path
        d={`M -${buildingWidth} -${buildingHeight} L 0 -${buildingHeight + 8} L ${buildingWidth} -${buildingHeight} L 0 -${buildingHeight + 4} Z`}
        fill="#A1887F"
        stroke="#6D4C41"
        strokeWidth={1}
      />

      {/* Wood planks texture */}
      {Array.from({ length: 3 }).map((_, i) => (
        <Path
          key={i}
          d={`M -${buildingWidth - 2} -${4 + i * 6} L -2 -${8 + i * 6}`}
          stroke="#8B7355"
          strokeWidth={0.5}
          opacity={0.5}
        />
      ))}

      {/* Large door */}
      <Rect
        x={1}
        y={-14}
        width={buildingWidth - 4}
        height={14}
        fill="#6D4C41"
        stroke="#5D4037"
        strokeWidth={1}
      />

      {/* Door cross beams */}
      <Path
        d={`M 1 -14 L ${buildingWidth - 3} 0 M 1 0 L ${buildingWidth - 3} -14`}
        stroke="#8B7355"
        strokeWidth={1}
      />

      {/* Crates inside (visible through door) */}
      {level >= 2 && (
        <G>
          <Rect x={3} y={-8} width={4} height={4} fill="#A1887F" stroke="#6D4C41" strokeWidth={0.5} />
          <Rect x={8} y={-6} width={3} height={3} fill="#8D6E63" stroke="#6D4C41" strokeWidth={0.5} />
        </G>
      )}

      {/* Selection glow */}
      {selected && (
        <Path
          d={`M -${buildingWidth + 2} 1 L 0 8 L ${buildingWidth + 2} 1 L 0 -6 Z`}
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default StorageSprite;
