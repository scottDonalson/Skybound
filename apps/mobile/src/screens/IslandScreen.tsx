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
import { StatusBar } from 'expo-status-bar';
import { IslandGrid } from '../components/buildings';
import { ResourceBar } from '../components/resources';
import { WeatherPanel, WeatherToast } from '../components/weather';
import { useGameStore } from '../stores';
import { useGameLoop } from '../hooks';
import { colors } from '../theme/colors';
import { fontSizes, spacing, borderRadius } from '../theme/typography';
import { Position, BuildingType } from '../types';
import { BUILDINGS } from '../config/buildings';

const BUILDABLE_TYPES: BuildingType[] = [
  'wispCollector',
  'condenser',
  'dwelling',
  'storage',
];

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

const getResourceIcon = (resource: string): string => {
  switch (resource) {
    case 'cloudWisps': return '☁️';
    case 'freshWater': return '💧';
    default: return '?';
  }
};

export const IslandScreen: React.FC = () => {
  useGameLoop();

  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);

  const addBuilding = useGameStore(state => state.addBuilding);
  const removeBuilding = useGameStore(state => state.removeBuilding);
  const canAfford = useGameStore(state => state.canAfford);

  const handleEmptyCellPress = (position: Position) => {
    setSelectedPosition(position);
    setShowBuildMenu(true);
  };

  const handleBuildingPress = (buildingId: string) => {
    const building = useGameStore.getState().getBuilding(buildingId);
    if (building) {
      const def = BUILDINGS[building.type];
      const levelMultiplier = { 1: '100%', 2: '150%', 3: '225%', 4: '350%' }[building.level] || '100%';

      Alert.alert(
        `${def.name}`,
        `Level ${building.level} (${levelMultiplier} efficiency)\n\n${def.description}`,
        [{ text: 'OK' }]
      );
    }
  };

  const handleBuildingLongPress = (buildingId: string) => {
    Alert.alert(
      'Remove Building?',
      'This will destroy the building permanently.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeBuilding(buildingId),
        },
      ]
    );
  };

  const handleBuild = (type: BuildingType) => {
    if (selectedPosition) {
      const success = addBuilding(type, selectedPosition);
      if (!success) {
        Alert.alert('Cannot Build', 'Not enough resources or position is occupied.');
      }
    }
    setShowBuildMenu(false);
    setSelectedPosition(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <WeatherToast />

      <View style={styles.header}>
        <Text style={styles.title}>Ventorum</Text>
        <Text style={styles.subtitle}>The Unfinished World</Text>
      </View>

      <View style={styles.resourceContainer}>
        <ResourceBar />
        <WeatherPanel />
      </View>

      <View style={styles.gridContainer}>
        <IslandGrid
          onCellPress={handleEmptyCellPress}
          onBuildingPress={handleBuildingPress}
          onBuildingLongPress={handleBuildingLongPress}
        />
      </View>

      <View style={styles.tipContainer}>
        <Text style={styles.tipText}>
          Tap cells to build. Long-press buildings to remove.
        </Text>
      </View>

      <Modal
        visible={showBuildMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBuildMenu(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowBuildMenu(false)}
        >
          <View style={styles.menuContainer}>
            <Text style={styles.menuTitle}>Build</Text>
            {BUILDABLE_TYPES.map(type => {
              const def = BUILDINGS[type];
              const affordable = canAfford(def.baseCost);
              const hasCost = Object.keys(def.baseCost).length > 0;
              const costText = Object.entries(def.baseCost)
                .map(([res, amt]) => `${amt} ${getResourceIcon(res)}`)
                .join(' ');

              return (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.buildOption,
                    !affordable && hasCost && styles.buildOptionDisabled,
                  ]}
                  onPress={() => handleBuild(type)}
                  disabled={!affordable && hasCost}
                >
                  <Text style={styles.buildIcon}>{getBuildingIcon(type)}</Text>
                  <View style={styles.buildInfo}>
                    <Text style={styles.buildName}>{def.name}</Text>
                    <Text style={styles.buildCost}>{costText || 'Free'}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.skyLight,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    alignItems: 'center',
  },
  title: {
    fontSize: fontSizes.title,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  resourceContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  gridContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tipContainer: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    alignItems: 'center',
  },
  tipText: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    width: '80%',
    maxWidth: 300,
  },
  menuTitle: {
    fontSize: fontSizes.xl,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  buildOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cloudSoft,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  buildOptionDisabled: {
    opacity: 0.5,
  },
  buildIcon: {
    fontSize: 28,
    marginRight: spacing.md,
  },
  buildInfo: {
    flex: 1,
  },
  buildName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  buildCost: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
});

export default IslandScreen;
