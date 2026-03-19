import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  Text,
  Modal,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useGameStore } from '../stores';
import { colors } from '../theme/colors';
import { fontSizes, spacing, borderRadius } from '../theme/typography';
import { Position, BuildingType, Building } from '../types';
import { BUILDINGS } from '../config/buildings';
import { GRID_SIZE, CELL_SIZE, CELL_GAP, TICK_INTERVAL_MS } from '../config/constants';
import { buildingColors, levelColors } from '../theme/colors';

const getBuildingIcon = (type: BuildingType): string => {
  switch (type) {
    case 'wispCollector': return '☁️';
    case 'condenser': return '💧';
    case 'dwelling': return '🏠';
    case 'storage': return '📦';
    case 'workshop': return '🔧';
    default: return '?';
  }
};

const BUILDABLE_TYPES: BuildingType[] = ['wispCollector', 'condenser', 'dwelling', 'storage'];

export const IslandScreen: React.FC = () => {
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);

  const buildings = useGameStore(state => state.buildings);
  const resources = useGameStore(state => state.resources);
  const resourceCaps = useGameStore(state => state.resourceCaps);
  const citizens = useGameStore(state => state.citizens);
  const addBuilding = useGameStore(state => state.addBuilding);
  const removeBuilding = useGameStore(state => state.removeBuilding);
  const getBuildingAt = useGameStore(state => state.getBuildingAt);
  const initializeGame = useGameStore(state => state.initializeGame);
  const processTick = useGameStore(state => state.processTick);
  const canAfford = useGameStore(state => state.canAfford);

  // Initialize and run game loop
  useEffect(() => {
    initializeGame();
    const interval = setInterval(() => {
      processTick();
    }, TICK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  const handleCellPress = (position: Position) => {
    const building = getBuildingAt(position);
    if (building) {
      const def = BUILDINGS[building.type];
      alert(`${def.name} (Level ${building.level})\n${def.description}`);
    } else {
      setSelectedPosition(position);
      setShowBuildMenu(true);
    }
  };

  const handleBuild = (type: BuildingType) => {
    if (selectedPosition) {
      addBuilding(type, selectedPosition);
    }
    setShowBuildMenu(false);
    setSelectedPosition(null);
  };

  const renderGrid = () => {
    const rows = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      const cells = [];
      for (let x = 0; x < GRID_SIZE; x++) {
        const position: Position = { x, y };
        const building = getBuildingAt(position);

        cells.push(
          <TouchableOpacity
            key={`${x}-${y}`}
            style={[
              styles.cell,
              building ? { backgroundColor: buildingColors[building.type] } : styles.emptyCell,
              building && building.level > 1 && { borderColor: levelColors[building.level], borderWidth: 2 }
            ]}
            onPress={() => handleCellPress(position)}
          >
            {building ? (
              <>
                <Text style={styles.buildingIcon}>{getBuildingIcon(building.type)}</Text>
                {building.level > 1 && (
                  <View style={[styles.levelBadge, { backgroundColor: levelColors[building.level] }]}>
                    <Text style={styles.levelText}>{building.level}</Text>
                  </View>
                )}
              </>
            ) : (
              <Text style={styles.emptyIcon}>+</Text>
            )}
          </TouchableOpacity>
        );
      }
      rows.push(<View key={y} style={styles.row}>{cells}</View>);
    }
    return rows;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Skybound</Text>
      </View>

      {/* Resources */}
      <View style={styles.resourceBar}>
        <View style={styles.resourceItem}>
          <Text>☁️ {Math.floor(resources.cloudWisps)} / {resourceCaps.cloudWisps}</Text>
        </View>
        <View style={styles.resourceItem}>
          <Text>💧 {Math.floor(resources.freshWater)} / {resourceCaps.freshWater}</Text>
        </View>
        <View style={styles.resourceItem}>
          <Text>👥 {Math.floor(citizens)}</Text>
        </View>
      </View>

      {/* Grid */}
      <View style={styles.gridContainer}>
        <View style={styles.island}>
          {renderGrid()}
        </View>
      </View>

      {/* Tip */}
      <Text style={styles.tip}>Tap cells to build</Text>

      {/* Build Menu */}
      <Modal visible={showBuildMenu} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          onPress={() => setShowBuildMenu(false)}
          activeOpacity={1}
        >
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Build</Text>
            {BUILDABLE_TYPES.map(type => {
              const def = BUILDINGS[type];
              const affordable = canAfford(def.baseCost);
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.menuItem, !affordable && styles.menuItemDisabled]}
                  onPress={() => handleBuild(type)}
                  disabled={!affordable}
                >
                  <Text style={styles.menuIcon}>{getBuildingIcon(type)}</Text>
                  <Text style={styles.menuName}>{def.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.skyLight,
  },
  header: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  title: {
    fontSize: fontSizes.title,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  resourceBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: spacing.md,
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
  },
  resourceItem: {
    alignItems: 'center',
  },
  gridContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  island: {
    backgroundColor: colors.woodLight,
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
  },
  row: {
    flexDirection: 'row',
    gap: CELL_GAP,
    marginBottom: CELL_GAP,
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCell: {
    backgroundColor: colors.cloudSoft,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  buildingIcon: {
    fontSize: 24,
  },
  emptyIcon: {
    fontSize: 18,
    color: colors.inactive,
  },
  levelBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: 'white',
  },
  tip: {
    textAlign: 'center',
    padding: spacing.lg,
    color: colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menu: {
    backgroundColor: 'white',
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    width: '80%',
    maxWidth: 300,
  },
  menuTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  menuItemDisabled: {
    opacity: 0.5,
  },
  menuIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  menuName: {
    fontSize: fontSizes.md,
  },
});

export default IslandScreen;
