import React from 'react';
import { G, Path, Rect, Ellipse, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Dock with moored airship
export const AirshipDockSprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
}) => {
  const screen = gridToScreen(x, y);
  const dockHeight = 12;
  const airshipOffset = -20 - (level * 4);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`airship-balloon-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFCC80" />
          <Stop offset="50%" stopColor="#FFA726" />
          <Stop offset="100%" stopColor="#F57C00" />
        </LinearGradient>
        <LinearGradient id={`dock-wood-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#A1887F" />
          <Stop offset="100%" stopColor="#6D4C41" />
        </LinearGradient>
      </Defs>

      {/* Dock platform */}
      <Path
        d="M -16 0 L 0 -8 L 16 0 L 0 8 Z"
        fill={`url(#dock-wood-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#5D4037'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Platform depth */}
      <Path
        d="M -16 0 L -16 4 L 0 12 L 0 8 Z"
        fill="#6D4C41"
        stroke="#5D4037"
        strokeWidth={1}
      />
      <Path
        d="M 16 0 L 16 4 L 0 12 L 0 8 Z"
        fill="#5D4037"
        stroke="#4E342E"
        strokeWidth={1}
      />

      {/* Mooring post */}
      <Rect
        x={-3}
        y={-dockHeight}
        width={6}
        height={dockHeight}
        fill="#795548"
        stroke="#5D4037"
        strokeWidth={1}
      />
      <Rect x={-4} y={-dockHeight} width={8} height={2} fill="#8D6E63" />

      {/* Rope to airship */}
      <Path
        d={`M 0 -${dockHeight} Q -10 ${airshipOffset + 10} 0 ${airshipOffset + 8}`}
        fill="none"
        stroke="#8D6E63"
        strokeWidth={1.5}
      />

      {/* Airship balloon */}
      <Ellipse
        cx={0}
        cy={airshipOffset}
        rx={14 + level}
        ry={8 + level}
        fill={`url(#airship-balloon-${x}-${y})`}
        stroke="#E65100"
        strokeWidth={1}
      />

      {/* Balloon stripes */}
      <Path
        d={`M -${10 + level} ${airshipOffset} L -${10 + level} ${airshipOffset - 6} M 0 ${airshipOffset - 8} L 0 ${airshipOffset + 8} M ${10 + level} ${airshipOffset} L ${10 + level} ${airshipOffset - 6}`}
        stroke="#FFCC80"
        strokeWidth={2}
        opacity={0.6}
      />

      {/* Gondola */}
      <Path
        d={`M -8 ${airshipOffset + 10} L -6 ${airshipOffset + 14} L 6 ${airshipOffset + 14} L 8 ${airshipOffset + 10} Z`}
        fill="#5D4037"
        stroke="#4E342E"
        strokeWidth={1}
      />

      {/* Rigging */}
      <Path
        d={`M -8 ${airshipOffset + 8} L -8 ${airshipOffset + 10} M 8 ${airshipOffset + 8} L 8 ${airshipOffset + 10}`}
        stroke="#8D6E63"
        strokeWidth={1}
      />

      {/* Propeller */}
      <G transform={`translate(0, ${airshipOffset + 14})`}>
        <Circle cx={0} cy={0} r={2} fill="#78909C" />
        <Path
          d="M -4 0 L 4 0 M 0 -3 L 0 3"
          stroke="#90A4AE"
          strokeWidth={1.5}
        />
      </G>

      {/* Extra details for higher levels */}
      {level >= 2 && (
        <G>
          {/* Cargo crates on dock */}
          <Rect x={-14} y={-4} width={4} height={4} fill="#8D6E63" stroke="#5D4037" strokeWidth={0.5} />
          <Rect x={10} y={-3} width={3} height={3} fill="#795548" stroke="#5D4037" strokeWidth={0.5} />
        </G>
      )}

      {level >= 3 && (
        <G>
          {/* Flag on mooring post */}
          <Rect x={-3} y={-dockHeight - 6} width={1} height={6} fill="#5D4037" />
          <Path
            d={`M -2 -${dockHeight + 6} L 6 -${dockHeight + 4} L -2 -${dockHeight + 2} Z`}
            fill="#E53935"
          />
        </G>
      )}

      {/* Selection glow */}
      {selected && (
        <Path
          d="M -18 1 L 0 10 L 18 1 L 0 -8 Z"
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default AirshipDockSprite;
