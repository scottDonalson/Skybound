import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  Animated,
} from 'react-native';
import { useGameStore } from '../stores';
import { colors, buildingColors, levelColors } from '../theme/colors';
import { fontSizes, spacing, borderRadius } from '../theme/typography';
import { Position, BuildingType, Building, Resources } from '../types';
import { BUILDINGS } from '../config/buildings';
import { CELL_SIZE, CELL_GAP, TICK_INTERVAL_MS, ISLAND_GRID_SIZES, MAX_BUILDING_LEVEL, USE_ISOMETRIC_VIEW } from '../config/constants';
import { ResourceBar } from '../components/resources/ResourceBar';
import { IslandSelector, AirshipPanel } from '../components/islands';
import { IsometricViewport } from '../components/isometric';
import { PrestigePanel } from '../components/prestige';
import { AchievementPanel, AchievementToast } from '../components/achievements';
import { WeatherPanel, WeatherToast } from '../components/weather';
import { ResearchPanel } from '../components/research';
import { QuestPanel } from '../components/quests';
import { TradingPanel } from '../components/trading';
import { ExpeditionPanel } from '../components/expeditions';
import { formatOfflineTime } from '../utils/offlineCalculator';
import { useStoreHydrated } from '../hooks/useStoreHydrated';

const getBuildingIcon = (type: BuildingType): string => {
  switch (type) {
    case 'wispCollector': return '☁️';
    case 'condenser': return '💧';
    case 'dwelling': return '🏠';
    case 'storage': return '📦';
    case 'workshop': return '🔧';
    case 'oreCollector': return '⛏️';
    case 'smelter': return '🔥';
    case 'cottonField': return '🌸';
    case 'loom': return '🧵';
    case 'airshipDock': return '🎈';
    case 'farm': return '🌾';
    case 'observatory': return '🔭';
    case 'tradingPost': return '🏪';
    default: return '?';
  }
};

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
  'farm',
  'observatory',
  'tradingPost',
];

// Offline Progress Modal
interface OfflineModalProps {
  visible: boolean;
  onClose: () => void;
  elapsed: number;
  gains: Partial<Resources>;
  citizenGain: number;
}

const OfflineProgressModal: React.FC<OfflineModalProps> = ({
  visible,
  onClose,
  elapsed,
  gains,
  citizenGain,
}) => {
  if (!visible) return null;

  const hasGains = Object.values(gains).some(v => v && v > 0) || citizenGain > 0;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.offlineModal}>
          <Text style={styles.offlineTitle}>Welcome Back!</Text>
          <Text style={styles.offlineTime}>You were away for {formatOfflineTime(elapsed)}</Text>

          {hasGains ? (
            <>
              <Text style={styles.offlineSubtitle}>You earned:</Text>
              <View style={styles.offlineGains}>
                {gains.cloudWisps ? <Text style={styles.gainText}>☁️ +{Math.floor(gains.cloudWisps)} Wisps</Text> : null}
                {gains.freshWater ? <Text style={styles.gainText}>💧 +{Math.floor(gains.freshWater)} Water</Text> : null}
                {gains.skyOre ? <Text style={styles.gainText}>🪨 +{Math.floor(gains.skyOre)} Ore</Text> : null}
                {gains.metalIngots ? <Text style={styles.gainText}>🔩 +{Math.floor(gains.metalIngots)} Ingots</Text> : null}
                {gains.cloudCotton ? <Text style={styles.gainText}>🌸 +{Math.floor(gains.cloudCotton)} Cotton</Text> : null}
                {gains.cloth ? <Text style={styles.gainText}>🧵 +{Math.floor(gains.cloth)} Cloth</Text> : null}
                {gains.skyBerries ? <Text style={styles.gainText}>🫐 +{Math.floor(gains.skyBerries)} Berries</Text> : null}
                {citizenGain > 0 ? <Text style={styles.gainText}>👥 +{Math.floor(citizenGain)} Citizens</Text> : null}
              </View>
            </>
          ) : (
            <Text style={styles.offlineSubtitle}>No production while away</Text>
          )}

          <TouchableOpacity style={styles.offlineButton} onPress={onClose}>
            <Text style={styles.offlineButtonText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Island Unlock Modal
interface UnlockModalProps {
  visible: boolean;
  islandName: string;
  onClose: () => void;
}

const IslandUnlockModal: React.FC<UnlockModalProps> = ({ visible, islandName, onClose }) => {
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.unlockModal}>
          <Text style={styles.unlockEmoji}>🏝️</Text>
          <Text style={styles.unlockTitle}>New Island Discovered!</Text>
          <Text style={styles.unlockName}>{islandName}</Text>
          <Text style={styles.unlockDesc}>You can now travel to this island and build new structures!</Text>
          <TouchableOpacity style={styles.unlockButton} onPress={onClose}>
            <Text style={styles.unlockButtonText}>Explore</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export const IslandScreen: React.FC = () => {
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(null);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [offlineData, setOfflineData] = useState<{ elapsed: number; gains: Partial<Resources>; citizenGain: number }>({ elapsed: 0, gains: {}, citizenGain: 0 });
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockedIslandName, setUnlockedIslandName] = useState('');

  const prevIslandCount = useRef(1);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const buildings = useGameStore(state => state.buildings);
  const resources = useGameStore(state => state.resources);
  const resourceCaps = useGameStore(state => state.resourceCaps);
  const currentIslandId = useGameStore(state => state.currentIslandId);
  const islands = useGameStore(state => state.islands);
  const addBuilding = useGameStore(state => state.addBuilding);
  const getBuildingAt = useGameStore(state => state.getBuildingAt);
  const getBuilding = useGameStore(state => state.getBuilding);
  const mergeBuildings = useGameStore(state => state.mergeBuildings);
  const initializeGame = useGameStore(state => state.initializeGame);
  const processTick = useGameStore(state => state.processTick);
  const canAfford = useGameStore(state => state.canAfford);
  const hydrated = useStoreHydrated();

  const currentIsland = islands.find(i => i.id === currentIslandId);
  const gridSize = currentIsland?.gridSize || ISLAND_GRID_SIZES[currentIslandId] || 7;
  const islandBuildings = buildings.filter(b => b.islandId === currentIslandId);

  // Check for new island unlocks
  useEffect(() => {
    if (islands.length > prevIslandCount.current) {
      const newIsland = islands[islands.length - 1];
      setUnlockedIslandName(newIsland.name);
      setShowUnlockModal(true);
    }
    prevIslandCount.current = islands.length;
  }, [islands.length]);

  // Initialize and check for offline progress
  useEffect(() => {
    // Wait for the saved game to load before touching it
    if (!hydrated) return;

    const saved = useGameStore.getState();
    const now = Date.now();
    const elapsed = now - saved.lastTickTime;

    // Show offline modal if away for more than 30 seconds
    if (saved.isInitialized && elapsed > 30000) {
      const prevResources = { ...saved.resources };
      const prevCitizens = saved.citizens;

      initializeGame();

      // Calculate gains after processing
      setTimeout(() => {
        const newState = useGameStore.getState();
        const gains: Partial<Resources> = {};

        if (newState.resources.cloudWisps > prevResources.cloudWisps) {
          gains.cloudWisps = newState.resources.cloudWisps - prevResources.cloudWisps;
        }
        if (newState.resources.freshWater > prevResources.freshWater) {
          gains.freshWater = newState.resources.freshWater - prevResources.freshWater;
        }
        if (newState.resources.skyOre > prevResources.skyOre) {
          gains.skyOre = newState.resources.skyOre - prevResources.skyOre;
        }
        if (newState.resources.metalIngots > prevResources.metalIngots) {
          gains.metalIngots = newState.resources.metalIngots - prevResources.metalIngots;
        }
        if (newState.resources.cloudCotton > prevResources.cloudCotton) {
          gains.cloudCotton = newState.resources.cloudCotton - prevResources.cloudCotton;
        }
        if (newState.resources.cloth > prevResources.cloth) {
          gains.cloth = newState.resources.cloth - prevResources.cloth;
        }
        if (newState.resources.skyBerries > prevResources.skyBerries) {
          gains.skyBerries = newState.resources.skyBerries - prevResources.skyBerries;
        }

        const citizenGain = newState.citizens - prevCitizens;

        setOfflineData({ elapsed, gains, citizenGain });
        setShowOfflineModal(true);
      }, 100);
    } else {
      initializeGame();
    }

    const interval = setInterval(() => {
      processTick();
    }, TICK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [hydrated]);

  // Pulse animation for selected building
  useEffect(() => {
    if (selectedBuilding) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 500, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [selectedBuilding]);

  const handleCellPress = (position: Position) => {
    const building = getBuildingAt(position, currentIslandId);

    if (building) {
      // If we have a selected building, try to merge
      if (selectedBuilding && selectedBuilding.id !== building.id) {
        if (
          selectedBuilding.type === building.type &&
          selectedBuilding.level === building.level &&
          selectedBuilding.level < MAX_BUILDING_LEVEL
        ) {
          // Merge!
          mergeBuildings(selectedBuilding.id, building.id);
          setSelectedBuilding(null);
          return;
        }
      }

      // Select/deselect this building
      if (selectedBuilding?.id === building.id) {
        setSelectedBuilding(null);
      } else {
        setSelectedBuilding(building);
      }
    } else {
      // Empty cell - open build menu
      setSelectedBuilding(null);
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
    if (cost.skyBerries) parts.push(`🫐${cost.skyBerries}`);
    return parts.length > 0 ? parts.join(' ') : 'Free';
  };

  const canMergeWith = (building: Building): boolean => {
    if (!selectedBuilding || selectedBuilding.id === building.id) return false;
    return (
      selectedBuilding.type === building.type &&
      selectedBuilding.level === building.level &&
      selectedBuilding.level < MAX_BUILDING_LEVEL
    );
  };

  // Handler for isometric tile press (unified with cell press)
  const handleIsometricTilePress = (position: Position, building?: Building) => {
    if (building) {
      // If we have a selected building, try to merge
      if (selectedBuilding && selectedBuilding.id !== building.id) {
        if (
          selectedBuilding.type === building.type &&
          selectedBuilding.level === building.level &&
          selectedBuilding.level < MAX_BUILDING_LEVEL
        ) {
          // Merge!
          mergeBuildings(selectedBuilding.id, building.id);
          setSelectedBuilding(null);
          return;
        }
      }

      // Select/deselect this building
      if (selectedBuilding?.id === building.id) {
        setSelectedBuilding(null);
      } else {
        setSelectedBuilding(building);
      }
    } else {
      // Empty cell - open build menu
      setSelectedBuilding(null);
      setSelectedPosition(position);
      setShowBuildMenu(true);
    }
  };

  const renderGrid = () => {
    const rows = [];
    for (let y = 0; y < gridSize; y++) {
      const cells = [];
      for (let x = 0; x < gridSize; x++) {
        const position: Position = { x, y };
        const building = getBuildingAt(position, currentIslandId);
        const isSelected = building && selectedBuilding?.id === building.id;
        const canMerge = building && canMergeWith(building);

        const cellContent = building ? (
          <>
            <Text style={styles.buildingIcon}>{getBuildingIcon(building.type)}</Text>
            {building.level > 1 && (
              <View style={[styles.levelBadge, { backgroundColor: levelColors[building.level] }]}>
                <Text style={styles.levelText}>{building.level}</Text>
              </View>
            )}
            {canMerge && (
              <View style={styles.mergeIndicator}>
                <Text style={styles.mergeText}>+</Text>
              </View>
            )}
          </>
        ) : (
          <Text style={styles.emptyIcon}>+</Text>
        );

        cells.push(
          <TouchableOpacity
            key={`${x}-${y}`}
            style={[
              styles.cell,
              building ? { backgroundColor: buildingColors[building.type] } : styles.emptyCell,
              building && building.level > 1 && { borderColor: levelColors[building.level], borderWidth: 2 },
              isSelected && styles.selectedCell,
              canMerge && styles.mergeableCell,
            ]}
            onPress={() => handleCellPress(position)}
          >
            {isSelected ? (
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                {cellContent}
              </Animated.View>
            ) : (
              cellContent
            )}
          </TouchableOpacity>
        );
      }
      rows.push(<View key={y} style={styles.row}>{cells}</View>);
    }
    return rows;
  };

  // Get selected building info
  const selectedBuildingDef = selectedBuilding ? BUILDINGS[selectedBuilding.type] : null;

  return (
    <View style={styles.container}>
      {/* Toast notifications */}
      <AchievementToast />
      <WeatherToast />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>Ventorum</Text>
          <AchievementPanel />
          <QuestPanel />
          <ResearchPanel />
          <TradingPanel />
          <ExpeditionPanel />
          <PrestigePanel />
        </View>
        {currentIsland && (
          <Text style={styles.subtitle}>{currentIsland.name}</Text>
        )}
      </View>

      <View style={styles.content}>
        <IslandSelector />
        <ResourceBar />
        <WeatherPanel />

        {/* Selected Building Info Bar */}
        {selectedBuilding && selectedBuildingDef && (
          <View style={styles.selectionBar}>
            <Text style={styles.selectionIcon}>{getBuildingIcon(selectedBuilding.type)}</Text>
            <View style={styles.selectionInfo}>
              <Text style={styles.selectionName}>
                {selectedBuildingDef.name} (Lv.{selectedBuilding.level})
              </Text>
              <Text style={styles.selectionHint}>
                {selectedBuilding.level < MAX_BUILDING_LEVEL
                  ? 'Tap matching building to merge'
                  : 'Max level reached'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.deselectBtn}
              onPress={() => setSelectedBuilding(null)}
            >
              <Text style={styles.deselectText}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Grid - Isometric or Classic */}
        {USE_ISOMETRIC_VIEW ? (
          <View style={styles.isometricContainer}>
            <IsometricViewport
              buildings={islandBuildings}
              gridSize={gridSize}
              selectedBuildingId={selectedBuilding?.id}
              canMergeWith={canMergeWith}
              onTilePress={handleIsometricTilePress}
            />
          </View>
        ) : (
          <View style={styles.gridContainer}>
            <View style={styles.island}>
              {renderGrid()}
            </View>
          </View>
        )}

        <AirshipPanel />

        <Text style={styles.tip}>
          Tap buildings to select • Tap matching buildings to merge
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

      {/* Offline Progress Modal */}
      <OfflineProgressModal
        visible={showOfflineModal}
        onClose={() => setShowOfflineModal(false)}
        elapsed={offlineData.elapsed}
        gains={offlineData.gains}
        citizenGain={offlineData.citizenGain}
      />

      {/* Island Unlock Modal */}
      <IslandUnlockModal
        visible={showUnlockModal}
        islandName={unlockedIslandName}
        onClose={() => setShowUnlockModal(false)}
      />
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
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    width: '100%',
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
  isometricContainer: {
    flex: 1,
    marginVertical: spacing.md,
    minHeight: 300,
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
  selectedCell: {
    borderWidth: 3,
    borderColor: colors.primary,
    borderStyle: 'solid',
  },
  mergeableCell: {
    borderWidth: 3,
    borderColor: colors.success,
    borderStyle: 'solid',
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
  mergeIndicator: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mergeText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: 'white',
  },
  // Selection bar
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  selectionIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  selectionInfo: {
    flex: 1,
  },
  selectionName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  selectionHint: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  deselectBtn: {
    padding: spacing.sm,
  },
  deselectText: {
    fontSize: 18,
    color: colors.textSecondary,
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
  // Offline modal
  offlineModal: {
    backgroundColor: 'white',
    padding: spacing.xl,
    borderRadius: borderRadius.xl,
    width: '85%',
    maxWidth: 320,
    alignItems: 'center',
  },
  offlineTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  offlineTime: {
    fontSize: fontSizes.md,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  offlineSubtitle: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  offlineGains: {
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  gainText: {
    fontSize: fontSizes.md,
    color: colors.success,
    marginBottom: spacing.xs,
  },
  offlineButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  offlineButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: fontSizes.md,
  },
  // Unlock modal
  unlockModal: {
    backgroundColor: 'white',
    padding: spacing.xl,
    borderRadius: borderRadius.xl,
    width: '85%',
    maxWidth: 320,
    alignItems: 'center',
  },
  unlockEmoji: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  unlockTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  unlockName: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  unlockDesc: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  unlockButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  unlockButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: fontSizes.md,
  },
});

export default IslandScreen;
