import React from 'react';
import { G, Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { ShoreTileProps } from '../types';
import { gridToScreen, getIsometricTilePath, ShoreDirection } from '../../utils/isometric';
import { ISO_TILE_WIDTH, ISO_TILE_HEIGHT, ISO_TILE_DEPTH } from '../../config/constants';

// Shore tile with beach/cliff edges based on water direction
export const ShoreTile: React.FC<ShoreTileProps> = ({ x, y, edges }) => {
  const screen = gridToScreen(x, y);
  const tilePath = getIsometricTilePath();
  const sandGradientId = `sand-${x}-${y}`;
  const cliffGradientId = `cliff-${x}-${y}`;

  const halfW = ISO_TILE_WIDTH / 2;
  const halfH = ISO_TILE_HEIGHT / 2;

  // Generate cliff side faces based on edges
  const hasNorthEdge = edges.includes('n') || edges.includes('nw') || edges.includes('ne');
  const hasEastEdge = edges.includes('e') || edges.includes('ne') || edges.includes('se');
  const hasSouthEdge = edges.includes('s') || edges.includes('se') || edges.includes('sw');
  const hasWestEdge = edges.includes('w') || edges.includes('sw') || edges.includes('nw');

  // Left cliff face path (visible when west/south edge)
  const leftCliffPath = `M -${halfW} 0 L 0 ${halfH} L 0 ${halfH + ISO_TILE_DEPTH} L -${halfW} ${ISO_TILE_DEPTH} Z`;

  // Right cliff face path (visible when east/south edge)
  const rightCliffPath = `M ${halfW} 0 L 0 ${halfH} L 0 ${halfH + ISO_TILE_DEPTH} L ${halfW} ${ISO_TILE_DEPTH} Z`;

  return (
    <G transform={`translate(${screen.x}, ${screen.y})`}>
      <Defs>
        <LinearGradient id={sandGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#FFF8E1" />
          <Stop offset="50%" stopColor="#FFE082" />
          <Stop offset="100%" stopColor="#FFD54F" />
        </LinearGradient>
        <LinearGradient id={cliffGradientId} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#A1887F" />
          <Stop offset="50%" stopColor="#8D6E63" />
          <Stop offset="100%" stopColor="#6D4C41" />
        </LinearGradient>
      </Defs>

      {/* Cliff faces (render behind top) */}
      {(hasWestEdge || hasSouthEdge) && (
        <Path
          d={leftCliffPath}
          fill={`url(#${cliffGradientId})`}
          stroke="#5D4037"
          strokeWidth={1}
        />
      )}
      {(hasEastEdge || hasSouthEdge) && (
        <Path
          d={rightCliffPath}
          fill={`url(#${cliffGradientId})`}
          stroke="#5D4037"
          strokeWidth={1}
          opacity={0.85}
        />
      )}

      {/* Top face - sandy beach */}
      <Path
        d={tilePath}
        fill={`url(#${sandGradientId})`}
        stroke="#FFB300"
        strokeWidth={1}
      />

      {/* Beach texture (small dots for sand) */}
      <G opacity={0.3}>
        <Path
          d="M -10 -4 L -9 -4 M -5 2 L -4 2 M 6 -2 L 7 -2 M 12 4 L 13 4 M 0 -8 L 1 -8"
          stroke="#D7CCC8"
          strokeWidth={2}
          strokeLinecap="round"
        />
      </G>
    </G>
  );
};

export default ShoreTile;
