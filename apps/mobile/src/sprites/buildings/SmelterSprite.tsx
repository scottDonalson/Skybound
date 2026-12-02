import React from 'react';
import { G, Path, Rect, Circle, Ellipse, Defs, LinearGradient, Stop, RadialGradient } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Furnace/smelter for processing ore into ingots
export const SmelterSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const furnaceHeight = 22 + (level * 3);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`smelter-body-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#5D4037" />
          <Stop offset="50%" stopColor="#795548" />
          <Stop offset="100%" stopColor="#5D4037" />
        </LinearGradient>
        <RadialGradient id={`smelter-glow-${x}-${y}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#FF6D00" />
          <Stop offset="50%" stopColor="#FF3D00" />
          <Stop offset="100%" stopColor="#DD2C00" />
        </RadialGradient>
      </Defs>

      {/* Main furnace body */}
      <Ellipse
        cx={0}
        cy={-furnaceHeight / 2}
        rx={12}
        ry={furnaceHeight / 2}
        fill={`url(#smelter-body-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#3E2723'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Brick texture */}
      {Array.from({ length: 4 }).map((_, i) => (
        <Path
          key={i}
          d={`M -10 -${6 + i * 6} L 10 -${6 + i * 6}`}
          stroke="#3E2723"
          strokeWidth={0.5}
          opacity={0.5}
        />
      ))}

      {/* Furnace opening */}
      <Ellipse
        cx={0}
        cy={-6}
        rx={8}
        ry={4}
        fill={isProducing ? `url(#smelter-glow-${x}-${y})` : '#1A1A1A'}
        stroke="#3E2723"
        strokeWidth={1}
      />

      {/* Fire when producing */}
      {isProducing && (
        <G>
          <Path
            d="M -4 -8 Q 0 -16 4 -8"
            fill="#FF6D00"
            opacity={0.8}
          />
          <Path
            d="M -2 -8 Q 0 -12 2 -8"
            fill="#FFAB00"
            opacity={0.9}
          />
        </G>
      )}

      {/* Chimney */}
      <Rect
        x={-4}
        y={-furnaceHeight - 8}
        width={8}
        height={10}
        fill="#5D4037"
        stroke="#3E2723"
        strokeWidth={1}
      />

      {/* Smoke from chimney when producing */}
      {isProducing && (
        <G opacity={0.4}>
          <Circle cx={0} cy={-furnaceHeight - 12} r={3} fill="#9E9E9E" />
          <Circle cx={-3} cy={-furnaceHeight - 18} r={4} fill="#757575" />
          <Circle cx={2} cy={-furnaceHeight - 24} r={3} fill="#616161" />
        </G>
      )}

      {/* Metal bands */}
      <Ellipse cx={0} cy={-furnaceHeight + 2} rx={12} ry={3} fill="#37474F" />
      <Ellipse cx={0} cy={-4} rx={12} ry={3} fill="#37474F" />

      {/* Ingot mold nearby */}
      {level >= 2 && (
        <G>
          <Rect x={14} y={-4} width={6} height={4} fill="#455A64" />
          <Rect x={15} y={-3} width={4} height={2} fill="#FF8F00" opacity={isProducing ? 1 : 0.3} />
        </G>
      )}

      {/* Selection glow */}
      {selected && (
        <Ellipse
          cx={0}
          cy={2}
          rx={16}
          ry={6}
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default SmelterSprite;
