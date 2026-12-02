import React, { useState } from 'react';
import { View, StyleSheet, LayoutChangeEvent } from 'react-native';
import { Building, Position } from '../../types';
import { IsometricIsland } from './IsometricIsland';
import { colors } from '../../theme/colors';

interface IsometricViewportProps {
  buildings: Building[];
  gridSize: number;
  selectedBuildingId?: string;
  canMergeWith?: (building: Building) => boolean;
  onTilePress?: (position: Position, building?: Building) => void;
  producingBuildingIds?: Set<string>;
}

export const IsometricViewport: React.FC<IsometricViewportProps> = ({
  buildings,
  gridSize,
  selectedBuildingId,
  canMergeWith,
  onTilePress,
  producingBuildingIds,
}) => {
  const [dimensions, setDimensions] = useState({ width: 400, height: 400 });

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setDimensions({ width, height });
  };

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <IsometricIsland
        buildings={buildings}
        gridSize={gridSize}
        width={dimensions.width}
        height={dimensions.height}
        selectedBuildingId={selectedBuildingId}
        canMergeWith={canMergeWith}
        onTilePress={onTilePress}
        producingBuildingIds={producingBuildingIds}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.skyLight,
    overflow: 'hidden',
  },
});

export default IsometricViewport;
