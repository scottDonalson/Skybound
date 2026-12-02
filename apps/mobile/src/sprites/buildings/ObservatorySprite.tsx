import React from 'react';
import { G, Path, Rect, Circle, Ellipse, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';
import { BuildingSpriteProps } from '../types';
import { gridToScreen } from '../../utils/isometric';
import { levelColors } from '../../theme/colors';

// Observatory/telescope tower for research
export const ObservatorySprite: React.FC<BuildingSpriteProps> = ({
  x,
  y,
  onPress,
  selected,
  level = 1,
  isProducing,
}) => {
  const screen = gridToScreen(x, y);
  const towerHeight = 30 + (level * 5);

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`} onPress={onPress}>
      <Defs>
        <LinearGradient id={`obs-wall-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#5C6BC0" />
          <Stop offset="50%" stopColor="#7986CB" />
          <Stop offset="100%" stopColor="#5C6BC0" />
        </LinearGradient>
        <RadialGradient id={`obs-dome-${x}-${y}`} cx="30%" cy="30%" r="70%">
          <Stop offset="0%" stopColor="#9FA8DA" />
          <Stop offset="100%" stopColor="#3F51B5" />
        </RadialGradient>
        <LinearGradient id={`obs-brass-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFD54F" />
          <Stop offset="100%" stopColor="#FFA000" />
        </LinearGradient>
      </Defs>

      {/* Tower base - cylindrical */}
      <Ellipse
        cx={0}
        cy={0}
        rx={12}
        ry={6}
        fill={`url(#obs-wall-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#3F51B5'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Tower body */}
      <Path
        d={`M -12 0 L -10 -${towerHeight} Q 0 -${towerHeight + 4} 10 -${towerHeight} L 12 0`}
        fill={`url(#obs-wall-${x}-${y})`}
        stroke={selected ? '#5DADE2' : '#3F51B5'}
        strokeWidth={selected ? 2 : 1}
      />

      {/* Window slits */}
      {Array.from({ length: level + 1 }).map((_, i) => (
        <Rect
          key={i}
          x={-2}
          y={-towerHeight + 8 + (i * 8)}
          width={4}
          height={5}
          fill="#FFF59D"
          opacity={isProducing ? 1 : 0.6}
          rx={1}
        />
      ))}

      {/* Observatory dome */}
      <Path
        d={`M -12 -${towerHeight} Q -12 -${towerHeight + 12} 0 -${towerHeight + 14} Q 12 -${towerHeight + 12} 12 -${towerHeight} Z`}
        fill={`url(#obs-dome-${x}-${y})`}
        stroke="#303F9F"
        strokeWidth={1}
      />

      {/* Dome slit opening */}
      <Path
        d={`M -2 -${towerHeight + 12} L -2 -${towerHeight} L 2 -${towerHeight} L 2 -${towerHeight + 12}`}
        fill="#1A237E"
        stroke="#3F51B5"
        strokeWidth={0.5}
      />

      {/* Telescope */}
      <G transform={`translate(0, -${towerHeight + 8}) rotate(-30)`}>
        <Rect x={0} y={-2} width={16} height={4} fill={`url(#obs-brass-${x}-${y})`} rx={1} />
        <Ellipse cx={16} cy={0} rx={3} ry={2.5} fill="#FFD54F" stroke="#FF8F00" strokeWidth={0.5} />
        <Circle cx={18} cy={0} r={1.5} fill="#81D4FA" />
      </G>

      {/* Stars when active */}
      {isProducing && (
        <G>
          <Circle cx={-8} cy={-towerHeight - 20} r={1} fill="#FFF59D" />
          <Circle cx={6} cy={-towerHeight - 24} r={1.5} fill="#FFEB3B" />
          <Circle cx={-4} cy={-towerHeight - 28} r={1} fill="#FFF176" />
        </G>
      )}

      {/* Brass trim bands */}
      <Ellipse cx={0} cy={-towerHeight} rx={10} ry={4} fill="none" stroke="#FFD54F" strokeWidth={2} />
      <Ellipse cx={0} cy={-8} rx={12} ry={5} fill="none" stroke="#FFA000" strokeWidth={1.5} />

      {/* Selection glow */}
      {selected && (
        <Ellipse
          cx={0}
          cy={2}
          rx={16}
          ry={8}
          fill="#5DADE2"
          opacity={0.3}
        />
      )}
    </G>
  );
};

export default ObservatorySprite;
