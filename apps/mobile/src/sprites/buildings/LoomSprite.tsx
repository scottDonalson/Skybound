import React from 'react';
import { G, Path, Rect, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Textile loom for weaving cloth
export const LoomSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const buildingHeight = 18 + (level * 2);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`loom-wood-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#A1887F" />
          <Stop offset="100%" stopColor="#6D4C41" />
        </LinearGradient>
        <LinearGradient id={`loom-cloth-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#CE93D8" />
          <Stop offset="100%" stopColor="#AB47BC" />
        </LinearGradient>
      </Defs>

      {/* Loom frame - left side */}
      <Rect
        x={-14}
        y={-buildingHeight}
        width={4}
        height={buildingHeight}
        fill={`url(#loom-wood-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#5D4037'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Loom frame - right side */}
      <Rect
        x={10}
        y={-buildingHeight}
        width={4}
        height={buildingHeight}
        fill={`url(#loom-wood-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#5D4037'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Top beam */}
      <Rect
        x={-14}
        y={-buildingHeight - 2}
        width={28}
        height={3}
        fill="#8D6E63"
        stroke="#5D4037"
        strokeWidth={1}
      />

      {/* Warp threads (vertical) */}
      {Array.from({ length: 8 }).map((_, i) => (
        <Line
          key={`warp-${i}`}
          x1={-10 + i * 3}
          y1={-buildingHeight + 2}
          x2={-10 + i * 3}
          y2={-4}
          stroke="#FFFDE7"
          strokeWidth={0.5}
        />
      ))}

      {/* Woven cloth section */}
      <Rect
        x={-10}
        y={-buildingHeight / 2}
        width={20}
        height={buildingHeight / 2 - 4}
        fill={`url(#loom-cloth-${x}-${y})`}
        opacity={0.9}
      />

      {/* Shuttle */}
      {isProducing && (
        <G>
          <Rect
            x={-6}
            y={-buildingHeight / 2 - 2}
            width={12}
            height={3}
            fill="#5D4037"
            rx={1}
          />
          <Rect x={-4} y={-buildingHeight / 2 - 1} width={8} height={1} fill="#CE93D8" />
        </G>
      )}

      {/* Heddle bar */}
      <Rect
        x={-12}
        y={-buildingHeight + 8}
        width={24}
        height={2}
        fill="#795548"
      />

      {/* Treadles at bottom */}
      <Path
        d="M -10 -2 L -6 0 L -2 -2 L 2 0 L 6 -2 L 10 0"
        fill="none"
        stroke="#5D4037"
        strokeWidth={2}
      />

      {/* Finished cloth roll */}
      {level >= 2 && (
        <G>
          <Rect x={16} y={-8} width={4} height={8} fill="#AB47BC" rx={2} />
          <Rect x={16} y={-8} width={4} height={1} fill="#CE93D8" />
        </G>
      )}

      {/* Decorative spindles for higher levels */}
      {level >= 3 && (
        <G>
          <Rect x={-18} y={-12} width={2} height={10} fill="#795548" />
          <Rect x={-19} y={-12} width={4} height={2} fill="#CE93D8" rx={1} />
        </G>
      )}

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

export default LoomSprite;
