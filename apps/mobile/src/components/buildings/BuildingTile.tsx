import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Building, BuildingType } from '../../types';
import { colors, buildingColors, levelColors } from '../../theme/colors';
import { fontSizes, borderRadius } from '../../theme/typography';
import { CELL_SIZE } from '../../config/constants';

interface BuildingTileProps {
  building?: Building;
  onPress?: () => void;
  onLongPress?: () => void;
  isEmpty?: boolean;
}

// Get emoji/icon for building type
const getBuildingIcon = (type: BuildingType): string => {
  switch (type) {
    case 'wispCollector':
      return '☁️';
    case 'condenser':
      return '💧';
    case 'dwelling':
      return '🏠';
    case 'storage':
      return '📦';
    case 'workshop':
      return '🔧';
    default:
      return '?';
  }
};

export const BuildingTile: React.FC<BuildingTileProps> = ({
  building,
  onPress,
  onLongPress,
  isEmpty = false,
}) => {
  if (isEmpty || !building) {
    return (
      <TouchableOpacity
        style={styles.emptyTile}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text style={styles.emptyIcon}>+</Text>
      </TouchableOpacity>
    );
  }

  const bgColor = buildingColors[building.type] || buildingColors.empty;
  const levelColor = levelColors[building.level] || levelColors[1];
  const icon = getBuildingIcon(building.type);

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.8}
      style={[
        styles.tile,
        { backgroundColor: bgColor },
        building.level > 1 && { borderColor: levelColor, borderWidth: 2 },
      ]}
    >
      <Text style={styles.icon}>{icon}</Text>
      {building.level > 1 && (
        <View style={[styles.levelBadge, { backgroundColor: levelColor }]}>
          <Text style={styles.levelText}>{building.level}</Text>
        </View>
      )}
      {building.isProducing && (
        <View style={styles.producingIndicator} />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  tile: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  emptyTile: {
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
  icon: {
    fontSize: 24,
  },
  emptyIcon: {
    fontSize: fontSizes.xl,
    color: colors.inactive,
  },
  levelBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: borderRadius.round,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelText: {
    fontSize: fontSizes.xs,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  producingIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 6,
    height: 6,
    borderRadius: borderRadius.round,
    backgroundColor: colors.success,
  },
});

export default BuildingTile;
