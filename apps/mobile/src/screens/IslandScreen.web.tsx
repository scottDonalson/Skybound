import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useGameStore } from '../stores';
import { colors, buildingColors, levelColors } from '../theme/colors';
import { fontSizes, spacing, borderRadius } from '../theme/typography';
import { Position, BuildingType, Building } from '../types';
import { BUILDINGS } from '../config/buildings';
import { CELL_SIZE, CELL_GAP, TICK_INTERVAL_MS, ISLAND_GRID_SIZES } from '../config/constants';
import { ResourceBar } from '../components/resources/ResourceBar';
import { IslandSelector, AirshipPanel } from '../components/islands';

const getBuildingIcon = (type: BuildingType): string => {
  switch (type) {
    case 'wispCollector': return '☁️';
    case 'condenser': return '💧';
    case 'dwelling': return '🏠';
    case 'storage': return '📦';
    case 'workshop': return '🔧';
    // V0.2 buildings
    case 'oreCollector': return '⛏️';
    case 'smelter': return '🔥';
    case 'cottonField': return '🌸';
    case 'loom': return '🧵';
    case 'airshipDock': return '🎈';
    default: return '?';
  }
};

// V0.2: All buildable types
const BUILDABLE_TYPES: BuildingType[] = [
  'wispCollector',
  'condenser',
  'dwelling',
  'storage',
  'oreCollector',
  'smelter',
  'cottonField',
  'loom',
  'airshipDock',
];

export const IslandScreen: React.FC = () => {
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);

  const buildings = useGameStore(state => state.buildings);
  const resources = useGameStore(state => state.resources);
  const currentIslandId = useGameStore(state => state.currentIslandId);
  const islands = useGameStore(state => state.islands);
  const addBuilding = useGameStore(state => state.addBuilding);
  const getBuildingAt = useGameStore(state => state.getBuildingAt);
  const initializeGame = useGameStore(state => state.initializeGame);
  const processTick = useGameStore(state => state.processTick);
  const canAfford = useGameStore(state => state.canAfford);

  // Get current island info
  const currentIsland = islands.find(i => i.id === currentIslandId);
  const gridSize = currentIsland?.gridSize || ISLAND_GRID_SIZES[currentIslandId] || 7;

  // Filter buildings for current island
  const islandBuildings = buildings.filter(b => b.islandId === currentIslandId);

  // Initialize and run game loop
  useEffect(() => {
    initializeGame();
    const interval = setInterval(() => {
      processTick();
    }, TICK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  const handleCellPress = (position: Position) => {
    const building = getBuildingAt(position, currentIslandId);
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

  const getCostDisplay = (cost: Partial<typeof resources>): string => {
    const parts: string[] = [];
    if (cost.cloudWisps) parts.push(`☁️${cost.cloudWisps}`);
    if (cost.freshWater) parts.push(`💧${cost.freshWater}`);
    if (cost.skyOre) parts.push(`🪨${cost.skyOre}`);
    if (cost.metalIngots) parts.push(`🔩${cost.metalIngots}`);
    if (cost.cloudCotton) parts.push(`🌸${cost.cloudCotton}`);
    if (cost.cloth) parts.push(`🧵${cost.cloth}`);
    return parts.length > 0 ? parts.join(' ') : 'Free';
  };

  const renderGrid = () => {
    const rows = [];
    for (let y = 0; y < gridSize; y++) {
      const cells = [];
      for (let x = 0; x < gridSize; x++) {
        const position: Position = { x, y };
        const building = getBuildingAt(position, currentIslandId);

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
        {currentIsland && (
          <Text style={styles.subtitle}>{currentIsland.name}</Text>
        )}
      </View>

      {/* Island Selector */}
      <View style={styles.content}>
        <IslandSelector />

        {/* Resources */}
        <ResourceBar />

        {/* Grid */}
        <View style={styles.gridContainer}>
          <View style={styles.island}>
            {renderGrid()}
          </View>
        </View>

        {/* Airship Panel */}
        <AirshipPanel />

        {/* Tip */}
        <Text style={styles.tip}>
          Tap cells to build • {islandBuildings.length} buildings on this island
        </Text>
      </View>

      {/* Build Menu */}
      <Modal visible={showBuildMenu} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          onPress={() => setShowBuildMenu(false)}
          activeOpacity={1}
        >
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>Build</Text>
            <ScrollView style={styles.menuScroll}>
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
                    <View style={styles.menuItemInfo}>
                      <Text style={styles.menuName}>{def.name}</Text>
                      <Text style={styles.menuCost}>{getCostDisplay(def.baseCost)}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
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
  subtitle: {
    fontSize: fontSizes.md,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  gridContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: spacing.md,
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
    maxWidth: 350,
    maxHeight: '70%',
  },
  menuTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  menuScroll: {
    maxHeight: 400,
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
  menuItemInfo: {
    flex: 1,
  },
  menuName: {
    fontSize: fontSizes.md,
    fontWeight: '500',
  },
  menuCost: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
});

export default IslandScreen;
