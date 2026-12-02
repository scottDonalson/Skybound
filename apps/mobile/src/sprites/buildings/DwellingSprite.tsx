import React from 'react';
import { G, Path, Rect, Polygon, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Small cozy house for citizens
export const DwellingSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
}) => {
  const screen = gridToScreen(x, y);
  const accentColor = levelColors[level] || '#85C1E9';
  const wallHeight = 16 + (level * 2);
  const roofHeight = 12 + (level * 2);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`dwelling-wall-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#FFECB3" />
          <Stop offset="50%" stopColor="#FFE082" />
          <Stop offset="100%" stopColor="#FFCA28" />
        </LinearGradient>
        <LinearGradient id={`dwelling-roof-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#A1887F" />
          <Stop offset="100%" stopColor="#6D4C41" />
        </LinearGradient>
      </Defs>

      {/* Left wall */}
      <Path
        d={`M -12 0 L -12 -${wallHeight} L 0 -${wallHeight + 4} L 0 -4 Z`}
        fill={`url(#dwelling-wall-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#F9A825'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Right wall */}
      <Path
        d={`M 12 0 L 12 -${wallHeight} L 0 -${wallHeight + 4} L 0 -4 Z`}
        fill="#FFD54F"
        stroke={selected ? '#5DADE2' : '#F9A825'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Roof */}
      <Polygon
        points={`0,-${wallHeight + roofHeight} -16,-${wallHeight} 0,-${wallHeight + 4} 16,-${wallHeight}`}
        fill={`url(#dwelling-roof-${x}-${y})`}
        stroke="#5D4037"
        strokeWidth={1}
      />

      {/* Door */}
      <Rect
        x={-3}
        y={-10}
        width={6}
        height={10}
        fill="#5D4037"
        rx={1}
      />
      <Rect
        x={1}
        y={-6}
        width={1}
        height={2}
        fill="#FFD54F"
      />

      {/* Windows (more with level) */}
      {level >= 2 && (
        <>
          <Rect x={-10} y={-wallHeight + 4} width={5} height={5} fill="#81D4FA" stroke="#5D4037" strokeWidth={0.5} />
          <Rect x={5} y={-wallHeight + 4} width={5} height={5} fill="#81D4FA" stroke="#5D4037" strokeWidth={0.5} />
        </>
      )}
      {level >= 3 && (
        <Rect x={-2} y={-wallHeight - roofHeight + 6} width={4} height={4} fill="#81D4FA" stroke="#5D4037" strokeWidth={0.5} />
      )}

      {/* Chimney */}
      {level >= 4 && (
        <G>
          <Rect x={6} y={-wallHeight - roofHeight + 2} width={4} height={10} fill="#795548" />
          <Rect x={5} y={-wallHeight - roofHeight + 2} width={6} height={2} fill="#5D4037" />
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

export default DwellingSprite;
