import React from 'react';
import { G, Path, Rect, Ellipse, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Water condensing apparatus with pipes and tanks
export const CondenserSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const accentColor = levelColors[level] || '#85C1E9';
  const tankHeight = 20 + (level * 3);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`condenser-tank-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#5DADE2" />
          <Stop offset="50%" stopColor="#85C1E9" />
          <Stop offset="100%" stopColor="#5DADE2" />
        </LinearGradient>
        <LinearGradient id={`condenser-metal-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#90A4AE" />
          <Stop offset="100%" stopColor="#607D8B" />
        </LinearGradient>
      </Defs>

      {/* Main water tank */}
      <Ellipse
        cx={0}
        cy={-tankHeight / 2}
        rx={10}
        ry={tankHeight / 2}
        fill={`url(#condenser-tank-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#0288D1'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Metal bands */}
      {Array.from({ length: level + 1 }).map((_, i) => (
        <Ellipse
          key={i}
          cx={0}
          cy={-tankHeight + 4 + (i * (tankHeight / (level + 1)))}
          rx={10}
          ry={2}
          fill={`url(#condenser-metal-${x}-${y})`}
        />
      ))}

      {/* Pipes */}
      <Path
        d="M -10 -8 L -16 -8 L -16 -4 M 10 -8 L 16 -8 L 16 -4"
        stroke="#607D8B"
        strokeWidth={3}
        fill="none"
      />

      {/* Water drops when producing */}
      {isProducing && (
        <G>
          <Circle cx={-16} cy={0} r={2} fill="#29B6F6" />
          <Circle cx={16} cy={2} r={2} fill="#29B6F6" />
        </G>
      )}

      {/* Water level indicator */}
      <Rect
        x={-3}
        y={-tankHeight + 4}
        width={6}
        height={tankHeight - 8}
        fill="none"
        stroke="#01579B"
        strokeWidth={1}
        rx={2}
      />
      <Rect
        x={-2}
        y={-tankHeight + 5 + ((1 - (level / 4)) * (tankHeight - 10))}
        width={4}
        height={(level / 4) * (tankHeight - 10)}
        fill="#4FC3F7"
        rx={1}
      />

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

export default CondenserSprite;
