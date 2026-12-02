import React from 'react';
import { G, Path, Rect, Circle, Ellipse, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { ISO_TILE_WIDTH, ISO_TILE_HEIGHT } from '../../config/constants';
import { levelColors } from '../../theme/colors';

// Garden/farm for growing sky berries
export const FarmSprite: React.FC<BuildingSpriteProps> = ({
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

  const plantPositions = [
    { cx: -12, cy: -4 },
    { cx: -4, cy: -8 },
    { cx: 4, cy: -4 },
    { cx: 12, cy: -8 },
    { cx: -8, cy: 0 },
    { cx: 8, cy: 0 },
  ];

  const visiblePlants = plantPositions.slice(0, 2 + level);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`farm-soil-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#6D4C41" />
          <Stop offset="50%" stopColor="#5D4037" />
          <Stop offset="100%" stopColor="#4E342E" />
        </LinearGradient>
      </Defs>

      {/* Tilled soil plot */}
      <Path
        d={`M 0 -${halfH} L ${halfW} 0 L 0 ${halfH} L -${halfW} 0 Z`}
        fill={`url(#farm-soil-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#3E2723'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Soil rows */}
      <Path
        d={`M -24 4 L 0 -8 M -16 8 L 8 -4 M -8 12 L 16 0`}
        stroke="#3E2723"
        strokeWidth={1}
        opacity={0.4}
      />

      {/* Berry plants */}
      {visiblePlants.map((pos, i) => (
        <G key={i} transform={`translate(${pos.cx}, ${pos.cy})`}>
          {/* Plant stem and leaves */}
          <Path
            d="M 0 0 L 0 -6 M -2 -3 Q -4 -4 -3 -6 M 2 -4 Q 4 -5 3 -7"
            stroke="#388E3C"
            strokeWidth={1.5}
            fill="none"
          />

          {/* Berry clusters */}
          <Circle cx={-2} cy={-8} r={2} fill="#8B5CF6" />
          <Circle cx={2} cy={-7} r={2} fill="#7C3AED" />
          <Circle cx={0} cy={-10} r={2} fill="#A78BFA" />

          {/* Glow when producing */}
          {isProducing && i < 2 && (
            <Circle cx={0} cy={-8} r={4} fill="#8B5CF6" opacity={0.3} />
          )}
        </G>
      ))}

      {/* Watering can for higher levels */}
      {level >= 2 && (
        <G transform="translate(18, -2)">
          <Ellipse cx={0} cy={0} rx={3} ry={2} fill="#607D8B" />
          <Path d="M 3 -1 L 6 -3 L 5 -2" stroke="#607D8B" strokeWidth={1.5} fill="none" />
        </G>
      )}

      {/* Fence for level 3+ */}
      {level >= 3 && (
        <G>
          <Rect x={-halfW + 2} y={-6} width={2} height={8} fill="#8D6E63" />
          <Rect x={halfW - 4} y={-6} width={2} height={8} fill="#8D6E63" />
        </G>
      )}

      {/* Scarecrow for level 4 */}
      {level >= 4 && (
        <G transform="translate(-18, -4)">
          <Rect x={-1} y={-12} width={2} height={12} fill="#5D4037" />
          <Rect x={-6} y={-10} width={12} height={2} fill="#5D4037" />
          <Circle cx={0} cy={-14} r={3} fill="#FFF59D" />
          <Path d="M -1 -15 L 1 -15 M -2 -13 L 2 -13" stroke="#3E2723" strokeWidth={0.5} />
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

export default FarmSprite;
