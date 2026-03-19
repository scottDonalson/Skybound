import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { BuildingTile } from './BuildingTile';
import { useGameStore } from '../../stores';
import { GRID_SIZE, CELL_SIZE, CELL_GAP } from '../../config/constants';
import { colors } from '../../theme/colors';
import { borderRadius, spacing, fontSizes } from '../../theme/typography';
import { Position } from '../../types';

interface IslandGridProps {
  onCellPress?: (position: Position) => void;
  onBuildingPress?: (buildingId: string) => void;
  onBuildingLongPress?: (buildingId: string) => void;
}

export const IslandGrid: React.FC<IslandGridProps> = ({
  onCellPress,
  onBuildingPress,
  onBuildingLongPress,
}) => {
  const getBuildingAt = useGameStore(state => state.getBuildingAt);

  const renderGrid = () => {
    const rows = [];

    for (let y = 0; y < GRID_SIZE; y++) {
      const cells = [];

      for (let x = 0; x < GRID_SIZE; x++) {
        const position: Position = { x, y };
        const building = getBuildingAt(position);

        cells.push(
          <View key={`${x}-${y}`} style={styles.cellWrapper}>
            {building ? (
              <BuildingTile
                building={building}
                onPress={() => onBuildingPress?.(building.id)}
                onLongPress={() => onBuildingLongPress?.(building.id)}
              />
            ) : (
              <TouchableOpacity
                style={styles.emptyCell}
                onPress={() => onCellPress?.(position)}
                activeOpacity={0.7}
              >
                <Text style={styles.emptyIcon}>+</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      }

      rows.push(
        <View key={y} style={styles.row}>
          {cells}
        </View>
      );
    }

    return rows;
  };

  const gridSize = GRID_SIZE * CELL_SIZE + (GRID_SIZE - 1) * CELL_GAP + spacing.lg * 2;

  return (
    <View style={[styles.container, { width: gridSize, height: gridSize }]}>
      <View style={styles.islandBase}>
        {renderGrid()}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  islandBase: {
    backgroundColor: colors.woodLight,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  row: {
    flexDirection: 'row',
    gap: CELL_GAP,
    marginBottom: CELL_GAP,
  },
  cellWrapper: {
    borderRadius: borderRadius.md,
  },
  emptyCell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.cloudSoft,
  },
  emptyIcon: {
    fontSize: fontSizes.xl,
    color: colors.inactive,
  },
});

export default IslandGrid;
