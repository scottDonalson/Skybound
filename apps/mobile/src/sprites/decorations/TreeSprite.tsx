import React from 'react';
import { G, Path, Ellipse, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { gridToScreen } from '../../utils/isometric';

interface TreeSpriteProps {
  x: number;
  y: number;
  variant?: 'pine' | 'oak' | 'palm';
  scale?: number;
}

export const TreeSprite: React.FC<TreeSpriteProps> = ({
  x,
  y,
  variant = 'pine',
  scale = 1,
}) => {
  const screen = gridToScreen(x, y);

  if (variant === 'pine') {
    return (
      <G transform={`translate(${screen.x}, ${screen.y}) scale(${scale})`}>
        <Defs>
          <LinearGradient id={`pine-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#2E7D32" />
            <Stop offset="100%" stopColor="#1B5E20" />
          </LinearGradient>
        </Defs>

        {/* Trunk */}
        <Path
          d="M -2 0 L -2 -8 L 2 -8 L 2 0 Z"
          fill="#5D4037"
        />

        {/* Pine layers */}
        <Path
          d="M 0 -8 L -8 -16 L 0 -14 L 8 -16 Z"
          fill={`url(#pine-${x}-${y})`}
        />
        <Path
          d="M 0 -14 L -10 -24 L 0 -20 L 10 -24 Z"
          fill="#388E3C"
        />
        <Path
          d="M 0 -20 L -8 -32 L 0 -28 L 8 -32 Z"
          fill="#43A047"
        />
        <Path
          d="M 0 -28 L -5 -38 L 0 -34 L 5 -38 Z"
          fill="#4CAF50"
        />
      </G>
    );
  }

  if (variant === 'oak') {
    return (
      <G transform={`translate(${screen.x}, ${screen.y}) scale(${scale})`}>
        <Defs>
          <LinearGradient id={`oak-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#66BB6A" />
            <Stop offset="100%" stopColor="#388E3C" />
          </LinearGradient>
        </Defs>

        {/* Trunk */}
        <Path
          d="M -3 0 L -2 -12 L 2 -12 L 3 0 Z"
          fill="#6D4C41"
        />

        {/* Foliage - fluffy oak shape */}
        <Circle cx={-6} cy={-18} r={6} fill={`url(#oak-${x}-${y})`} />
        <Circle cx={6} cy={-18} r={6} fill="#4CAF50" />
        <Circle cx={0} cy={-22} r={7} fill="#66BB6A" />
        <Circle cx={-4} cy={-26} r={5} fill="#81C784" />
        <Circle cx={4} cy={-26} r={5} fill="#A5D6A7" />
        <Circle cx={0} cy={-14} r={5} fill="#388E3C" />
      </G>
    );
  }

  // Palm tree variant
  return (
    <G transform={`translate(${screen.x}, ${screen.y}) scale(${scale})`}>
      {/* Curved trunk */}
      <Path
        d="M 0 0 Q 4 -15 2 -30"
        stroke="#8D6E63"
        strokeWidth={4}
        fill="none"
      />

      {/* Palm fronds */}
      <Path
        d="M 2 -30 Q -12 -35 -18 -26"
        stroke="#558B2F"
        strokeWidth={2}
        fill="none"
      />
      <Path
        d="M 2 -30 Q 16 -35 20 -26"
        stroke="#689F38"
        strokeWidth={2}
        fill="none"
      />
      <Path
        d="M 2 -30 Q -8 -40 -14 -32"
        stroke="#7CB342"
        strokeWidth={2}
        fill="none"
      />
      <Path
        d="M 2 -30 Q 12 -40 16 -32"
        stroke="#8BC34A"
        strokeWidth={2}
        fill="none"
      />
      <Path
        d="M 2 -30 Q 0 -42 -2 -36"
        stroke="#9CCC65"
        strokeWidth={2}
        fill="none"
      />

      {/* Coconuts */}
      <Circle cx={0} cy={-28} r={2} fill="#6D4C41" />
      <Circle cx={4} cy={-29} r={2} fill="#5D4037" />
    </G>
  );
};

export default TreeSprite;
