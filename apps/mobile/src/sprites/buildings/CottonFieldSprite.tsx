import React from 'react';
import { G, Path, Rect, Circle, Ellipse, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { ISO_TILE_WIDTH, ISO_TILE_HEIGHT } from '../../config/constants';
import { levelColors } from '../../theme/colors';

// Cotton field with fluffy cotton plants
export const CottonFieldSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const halfW = ISO_TILE_WIDTH / 2;
  const halfH = ISO_TILE_HEIGHT / 2;

  const cottonPositions = [
    { cx: -10, cy: -6 },
    { cx: 0, cy: -10 },
    { cx: 10, cy: -6 },
    { cx: -8, cy: -2 },
    { cx: 8, cy: -2 },
    { cx: 0, cy: -4 },
  ];

  const visibleCotton = cottonPositions.slice(0, 2 + level);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`field-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#8D6E63" />
          <Stop offset="50%" stopColor="#795548" />
          <Stop offset="100%" stopColor="#6D4C41" />
        </LinearGradient>
      </Defs>

      {/* Tilled soil base */}
      <Path
        d={`M 0 -${halfH} L ${halfW} 0 L 0 ${halfH} L -${halfW} 0 Z`}
        fill={`url(#field-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#5D4037'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Furrow lines */}
      <Path
        d={`M -20 0 L 0 -10 M -12 4 L 8 -6 M -4 8 L 16 -2`}
        stroke="#5D4037"
        strokeWidth={1}
        opacity={0.5}
      />

      {/* Cotton plants */}
      {visibleCotton.map((pos, i) => (
        <G key={i} transform={`translate(${pos.cx}, ${pos.cy})`}>
          {/* Stem */}
          <Path
            d="M 0 0 L 0 -8"
            stroke="#558B2F"
            strokeWidth={1.5}
          />
          {/* Leaves */}
          <Ellipse cx={-3} cy={-4} rx={2} ry={1} fill="#7CB342" />
          <Ellipse cx={3} cy={-5} rx={2} ry={1} fill="#8BC34A" />

          {/* Cotton ball */}
          <Circle cx={0} cy={-10} r={4} fill="#FAFAFA" stroke="#E0E0E0" strokeWidth={0.5} />
          <Circle cx={-2} cy={-11} r={2} fill="#FFFFFF" />
          <Circle cx={2} cy={-9} r={2} fill="#F5F5F5" />

          {/* Bloom effect when producing */}
          {isProducing && i < 3 && (
            <Circle cx={0} cy={-10} r={5} fill="#FFFFFF" opacity={0.3} />
          )}
        </G>
      ))}

      {/* Fence posts for higher levels */}
      {level >= 3 && (
        <G>
          <Rect x={-halfW + 2} y={-4} width={2} height={8} fill="#5D4037" />
          <Rect x={halfW - 4} y={-4} width={2} height={8} fill="#5D4037" />
          <Path
            d={`M -${halfW - 2} -2 L ${halfW - 2} -2`}
            stroke="#8D6E63"
            strokeWidth={1}
          />
        </G>
      )}

      {/* Selection glow */}
      {selected && (
        <Path
          d={`M 0 -${halfH + 2} L ${halfW + 2} 0 L 0 ${halfH + 2} L -${halfW + 2} 0 Z`}
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default CottonFieldSprite;
