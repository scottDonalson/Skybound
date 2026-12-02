import React from 'react';
import { G, Path, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import { SpriteProps } from '../types';
import { gridToScreen, getIsometricTilePath } from '../../utils/isometric';
import { ISO_TILE_WIDTH, ISO_TILE_HEIGHT } from '../../config/constants';

// Empty buildable tile indicator
export const EmptyTileSprite: React.FC<SpriteProps> = ({
  x,
  y,
  onPress,
  selected,
}) => {
  const screen = gridToScreen(x, y);
  const tilePath = getIsometricTilePath();

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`empty-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#E8F5E9" />
          <Stop offset="50%" stopColor="#C8E6C9" />
          <Stop offset="100%" stopColor="#A5D6A7" />
        </LinearGradient>
      </Defs>

      {/* Base tile with dashed border */}
      <Path
        d={tilePath}
        fill={`url(#empty-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#81C784'}
        strokeWidth={selected ? 2 : 1.5}
        strokeDasharray={selected ? 'none' : '4,4'}
        opacity={0.7}
      />

      {/* Plus sign indicator */}
      <G opacity={0.5}>
        <Rect x={-1} y={-6} width={2} height={12} fill="#66BB6A" rx={1} />
        <Rect x={-6} y={-1} width={12} height={2} fill="#66BB6A" rx={1} />
      </G>

      {/* Hover/selection glow */}
      {selected && (
        <Path
          d={tilePath}
          fill="#5DADE2"
          opacity={0.2}
        />
      )}
    </G>
  );
};

export default EmptyTileSprite;
