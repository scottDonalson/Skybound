import React from 'react';
import { G, Path, Rect, Circle, Ellipse, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Market stall / trading post
export const TradingPostSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
}) => {
  const screen = gridToScreen(x, y);
  const stallWidth = 16 + (level * 2);
  const awningHeight = 20;

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`trading-awning-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#C62828" />
          <Stop offset="25%" stopColor="#EF5350" />
          <Stop offset="50%" stopColor="#C62828" />
          <Stop offset="75%" stopColor="#EF5350" />
          <Stop offset="100%" stopColor="#C62828" />
        </LinearGradient>
        <LinearGradient id={`trading-wood-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#A1887F" />
          <Stop offset="100%" stopColor="#6D4C41" />
        </LinearGradient>
      </Defs>

      {/* Counter/table */}
      <Path
        d={`M -${stallWidth} 0 L 0 -6 L ${stallWidth} 0 L 0 6 Z`}
        fill={`url(#trading-wood-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#5D4037'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Counter front */}
      <Path
        d={`M -${stallWidth} 0 L -${stallWidth} 4 L 0 10 L 0 6 Z`}
        fill="#6D4C41"
        stroke="#5D4037"
        strokeWidth={1}
      />
      <Path
        d={`M ${stallWidth} 0 L ${stallWidth} 4 L 0 10 L 0 6 Z`}
        fill="#5D4037"
        stroke="#4E342E"
        strokeWidth={1}
      />

      {/* Support poles */}
      <Rect x={-stallWidth + 2} y={-awningHeight} width={3} height={awningHeight} fill="#795548" />
      <Rect x={stallWidth - 5} y={-awningHeight} width={3} height={awningHeight} fill="#795548" />

      {/* Awning */}
      <Path
        d={`M -${stallWidth + 4} -${awningHeight - 4} L 0 -${awningHeight + 4} L ${stallWidth + 4} -${awningHeight - 4} L ${stallWidth + 6} -${awningHeight - 8} L 0 -${awningHeight} L -${stallWidth + 6} -${awningHeight - 8} Z`}
        fill={`url(#trading-awning-${x}-${y})`}
        stroke="#B71C1C"
        strokeWidth={1}
      />

      {/* Awning scalloped edge */}
      <Path
        d={`M -${stallWidth + 4} -${awningHeight - 4} Q -${stallWidth} -${awningHeight - 2} -${stallWidth - 4} -${awningHeight - 4} Q -${stallWidth - 8} -${awningHeight - 2} -${stallWidth - 12} -${awningHeight - 4}`}
        fill="none"
        stroke="#FFCDD2"
        strokeWidth={1}
      />

      {/* Goods on counter */}
      <G>
        {/* Crates/baskets */}
        <Rect x={-12} y={-8} width={5} height={4} fill="#8D6E63" stroke="#5D4037" strokeWidth={0.5} />
        <Rect x={-6} y={-7} width={4} height={3} fill="#A1887F" stroke="#5D4037" strokeWidth={0.5} />

        {/* Items in baskets */}
        <Circle cx={-10} cy={-9} r={1.5} fill="#FFA726" />
        <Circle cx={-8} cy={-10} r={1.5} fill="#FF7043" />
        <Circle cx={-4} cy={-8} r={1} fill="#8BC34A" />
      </G>

      {/* Scale for higher levels */}
      {level >= 2 && (
        <G transform="translate(8, -8)">
          <Rect x={-1} y={-8} width={2} height={8} fill="#FFD54F" />
          <Path d="M -6 -8 L 0 -10 L 6 -8" stroke="#FFD54F" strokeWidth={1.5} fill="none" />
          <Ellipse cx={-6} cy={-6} rx={3} ry={1.5} fill="#FFA000" />
          <Ellipse cx={6} cy={-6} rx={3} ry={1.5} fill="#FFA000" />
        </G>
      )}

      {/* Coin purse / cash box */}
      {level >= 3 && (
        <G transform="translate(4, -4)">
          <Rect x={0} y={-4} width={6} height={4} fill="#5D4037" rx={1} />
          <Circle cx={3} cy={-2} r={1} fill="#FFD54F" />
        </G>
      )}

      {/* Sign for level 4 */}
      {level >= 4 && (
        <G>
          <Rect x={stallWidth + 2} y={-awningHeight + 4} width={1} height={12} fill="#5D4037" />
          <Rect x={stallWidth - 1} y={-awningHeight + 2} width={8} height={6} fill="#FFF59D" stroke="#5D4037" strokeWidth={0.5} rx={1} />
        </G>
      )}

      {/* Selection glow */}
      {selected && (
        <Path
          d={`M -${stallWidth + 2} 1 L 0 8 L ${stallWidth + 2} 1 L 0 -7 Z`}
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default TradingPostSprite;
