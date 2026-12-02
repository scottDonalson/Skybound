import React from 'react';
import { G, Path, Rect } from 'react-native-svg';
import { gridToScreen, getIsometricTilePath } from '../../utils/isometric';
import { Building } from '../../types';
import { BUILDING_SPRITES, EmptyTileSprite } from '../../sprites/buildings';

interface IsometricTileProps {
  x: number;
  y: number;
  building?: Building;
  onPress?: () => void;
  selected?: boolean;
  canMerge?: boolean;
  isProducing?: boolean;
}

export const IsometricTile: React.FC<IsometricTileProps> = ({
  x,
  y,
  building,
  onPress,
  selected,
  canMerge,
  isProducing,
}) => {
  if (!building) {
    return (
      <EmptyTileSprite
        x={x}
        y={y}
        onPress={onPress}
        selected={selected}
      />
    );
  }

  const SpriteComponent = BUILDING_SPRITES[building.type];

  if (!SpriteComponent) {
    // Fallback for unknown building types
    return (
      <EmptyTileSprite
        x={x}
        y={y}
        onPress={onPress}
        selected={selected}
      />
    );
  }

  return (
    <SpriteComponent
      x={x}
      y={y}
      onPress={onPress}
      selected={selected}
      level={building.level}
      canMerge={canMerge}
      isProducing={isProducing}
    />
  );
};

export default IsometricTile;
