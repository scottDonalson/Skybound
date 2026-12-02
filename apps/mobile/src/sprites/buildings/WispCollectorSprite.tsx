import React from 'react';
import { G, Path, Rect, Ellipse, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { ISO_TILE_WIDTH, ISO_TILE_HEIGHT, ISO_TILE_DEPTH } from '../../config/constants';
import { levelColors } from '../../theme/colors';

// Cloud-catching tower with ethereal wisp collection
export const WispCollectorSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const baseColor = '#E8F4F8';
  const accentColor = levelColors[level] || '#85C1E9';
  const buildingHeight = 28 + (level * 4);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`wisp-tower-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FAFAFA" />
          <Stop offset="100%" stopColor="#E0E0E0" />
        </LinearGradient>
      </Defs>

      {/* Tower base */}
      <Path
        d={`M -8 0 L -8 -${buildingHeight} L 8 -${buildingHeight} L 8 0 L 0 4 L -8 0 Z`}
        fill={`url(#wisp-tower-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#BDBDBD'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Tower windows */}
      {Array.from({ length: level }).map((_, i) => (
        <Rect
          key={i}
          x={-4}
          y={-buildingHeight + 6 + (i * 10)}
          width={8}
          height={6}
          fill={accentColor}
          opacity={0.8}
          rx={1}
        />
      ))}

      {/* Cloud dish at top */}
      <Ellipse
        cx={0}
        cy={-buildingHeight - 4}
        rx={12}
        ry={4}
        fill={baseColor}
        stroke="#BDBDBD"
        strokeWidth={1}
      />

      {/* Wisp particles (animated effect placeholder) */}
      {isProducing && (
        <G opacity={0.7}>
          <Circle cx={-6} cy={-buildingHeight - 10} r={2} fill="#E8F4F8" />
          <Circle cx={4} cy={-buildingHeight - 14} r={3} fill="#E8F4F8" />
          <Circle cx={0} cy={-buildingHeight - 18} r={2} fill="#E8F4F8" />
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

export default WispCollectorSprite;
