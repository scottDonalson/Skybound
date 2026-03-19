import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { Island } from '../../types';

interface IslandTabProps {
  island: Island;
  isActive: boolean;
  buildingCount: number;
  onPress: () => void;
}

const IslandTab: React.FC<IslandTabProps> = ({ island, isActive, buildingCount, onPress }) => {
  const getIslandIcon = (type: string): string => {
    switch (type) {
      case 'homestead': return '🏠';
      case 'mining': return '⛏️';
      case 'farming': return '🌾';
      default: return '🏝️';
    }
  };

  return (
    <TouchableOpacity
      style={[styles.tab, isActive && styles.activeTab]}
      onPress={onPress}
    >
      <Text style={styles.tabIcon}>{getIslandIcon(island.type)}</Text>
      <Text style={[styles.tabName, isActive && styles.activeTabName]}>
        {island.name}
      </Text>
      <Text style={styles.tabInfo}>{buildingCount} buildings</Text>
    </TouchableOpacity>
  );
};

export const IslandSelector: React.FC = () => {
  const islands = useGameStore(state => state.islands);
  const currentIslandId = useGameStore(state => state.currentIslandId);
  const buildings = useGameStore(state => state.buildings);
  const switchIsland = useGameStore(state => state.switchIsland);

  const getBuildingCount = (islandId: string) => {
    return buildings.filter(b => b.islandId === islandId).length;
  };

  if (islands.length <= 1) {
    return null; // Don't show selector if only one island
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {islands.map(island => (
          <IslandTab
            key={island.id}
            island={island}
            isActive={island.id === currentIslandId}
            buildingCount={getBuildingCount(island.id)}
            onPress={() => switchIsland(island.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    padding: spacing.sm,
  },
  scrollContent: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tab: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cloudSoft,
    alignItems: 'center',
    minWidth: 90,
  },
  activeTab: {
    backgroundColor: colors.primary,
  },
  tabIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  tabName: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  activeTabName: {
    color: colors.textOnDark,
  },
  tabInfo: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
});

export default IslandSelector;
