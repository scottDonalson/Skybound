import React from 'react';
import { G, Path, Polygon, Ellipse, Defs, LinearGradient, Stop } from 'react-native-svg';
import { gridToScreen } from '../../utils/isometric';

interface RockSpriteProps {
  x: number;
  y: number;
  variant?: 'small' | 'medium' | 'large' | 'cluster';
  scale?: number;
}

export const RockSprite: React.FC<RockSpriteProps> = ({
  x,
  y,
  variant = 'medium',
  scale = 1,
}) => {
  const screen = gridToScreen(x, y);

  if (variant === 'small') {
    return (
      <G transform={`translate(${screen.x}, ${screen.y}) scale(${scale})`}>
        <Defs>
          <LinearGradient id={`rock-sm-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#9E9E9E" />
            <Stop offset="100%" stopColor="#616161" />
          </LinearGradient>
        </Defs>

        <Polygon
          points="0,-6 6,-2 4,2 -4,2 -6,-2"
          fill={`url(#rock-sm-${x}-${y})`}
          stroke="#424242"
          strokeWidth={0.5}
        />
        {/* Highlight */}
        <Path
          d="M -2 -4 L 2 -3"
          stroke="#BDBDBD"
          strokeWidth={1}
          opacity={0.5}
        />
      </G>
    );
  }

  if (variant === 'medium') {
    return (
      <G transform={`translate(${screen.x}, ${screen.y}) scale(${scale})`}>
        <Defs>
          <LinearGradient id={`rock-md-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#BDBDBD" />
            <Stop offset="50%" stopColor="#9E9E9E" />
            <Stop offset="100%" stopColor="#757575" />
          </LinearGradient>
        </Defs>

        {/* Main rock body */}
        <Polygon
          points="0,-12 8,-6 10,0 6,4 -6,4 -10,0 -8,-6"
          fill={`url(#rock-md-${x}-${y})`}
          stroke="#616161"
          strokeWidth={1}
        />

        {/* Facet lines */}
        <Path
          d="M 0 -12 L 2 -4 L 6 4"
          stroke="#757575"
          strokeWidth={0.5}
          fill="none"
        />
        <Path
          d="M -8 -6 L -2 -2 L -6 4"
          stroke="#757575"
          strokeWidth={0.5}
          fill="none"
        />

        {/* Highlight */}
        <Path
          d="M -4 -8 L 2 -8"
          stroke="#E0E0E0"
          strokeWidth={1.5}
          opacity={0.6}
        />
      </G>
    );
  }

  if (variant === 'large') {
    return (
      <G transform={`translate(${screen.x}, ${screen.y}) scale(${scale})`}>
        <Defs>
          <LinearGradient id={`rock-lg-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#BDBDBD" />
            <Stop offset="100%" stopColor="#616161" />
          </LinearGradient>
        </Defs>

        {/* Large rock with multiple faces */}
        <Polygon
          points="0,-18 12,-10 14,-2 10,6 -10,6 -14,-2 -12,-10"
          fill={`url(#rock-lg-${x}-${y})`}
          stroke="#424242"
          strokeWidth={1}
        />

        {/* Face divisions */}
        <Path
          d="M 0 -18 L 4 -6 L 10 6"
          stroke="#757575"
          strokeWidth={1}
          fill="none"
        />
        <Path
          d="M -12 -10 L -4 -4 L -10 6"
          stroke="#757575"
          strokeWidth={1}
          fill="none"
        />
        <Path
          d="M 12 -10 L 6 0"
          stroke="#9E9E9E"
          strokeWidth={0.5}
          fill="none"
        />

        {/* Highlights */}
        <Path
          d="M -6 -14 L 4 -12"
          stroke="#E0E0E0"
          strokeWidth={2}
          opacity={0.5}
        />

        {/* Moss/lichen patches */}
        <Ellipse
          cx={-6}
          cy={2}
          rx={3}
          ry={2}
          fill="#8BC34A"
          opacity={0.4}
        />
      </G>
    );
  }

  // Cluster variant
  return (
    <G transform={`translate(${screen.x}, ${screen.y}) scale(${scale})`}>
      <Defs>
        <LinearGradient id={`rock-c1-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#9E9E9E" />
          <Stop offset="100%" stopColor="#616161" />
        </LinearGradient>
        <LinearGradient id={`rock-c2-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#BDBDBD" />
          <Stop offset="100%" stopColor="#757575" />
        </LinearGradient>
      </Defs>

      {/* Back rock */}
      <Polygon
        points="-8,-14 -2,-10 0,-4 -6,0 -12,-4 -14,-10"
        fill={`url(#rock-c1-${x}-${y})`}
        stroke="#424242"
        strokeWidth={0.5}
      />

      {/* Middle rock */}
      <Polygon
        points="6,-10 12,-6 10,2 2,4 -4,0 -2,-6"
        fill={`url(#rock-c2-${x}-${y})`}
        stroke="#616161"
        strokeWidth={0.5}
      />

      {/* Front small rock */}
      <Polygon
        points="-2,-4 4,-2 2,4 -6,4 -8,0"
        fill="#757575"
        stroke="#424242"
        strokeWidth={0.5}
      />

      {/* Highlights */}
      <Path
        d="M -10 -12 L -6 -10"
        stroke="#BDBDBD"
        strokeWidth={1}
        opacity={0.5}
      />
      <Path
        d="M 4 -8 L 8 -6"
        stroke="#E0E0E0"
        strokeWidth={1}
        opacity={0.4}
      />
    </G>
  );
};

export default RockSprite;
