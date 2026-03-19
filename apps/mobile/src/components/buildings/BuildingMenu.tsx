import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { BuildingType } from '../../types';
import { BUILDINGS } from '../../config/buildings';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';

interface BuildingMenuProps {
  onSelect: (type: BuildingType) => void;
  onClose: () => void;
}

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

export const BuildingMenu: React.FC<BuildingMenuProps> = ({ onSelect, onClose }) => {
  const canAfford = useGameStore(state => state.canAfford);
  const resources = useGameStore(state => state.resources);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Build</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {BUILDABLE_TYPES.map(type => {
          const def = BUILDINGS[type];
          const affordable = canAfford(def.baseCost);
          const hasCost = Object.keys(def.baseCost).length > 0;

          return (
            <TouchableOpacity
              key={type}
              style={[
                styles.buildingCard,
                !affordable && hasCost && styles.buildingCardDisabled,
              ]}
              onPress={() => onSelect(type)}
              disabled={!affordable && hasCost}
              activeOpacity={0.7}
            >
              <View style={styles.iconContainer}>
                <Text style={styles.buildingIcon}>{getBuildingIcon(type)}</Text>
              </View>

              <View style={styles.infoContainer}>
                <Text style={styles.buildingName}>{def.name}</Text>
                <Text style={styles.buildingDescription} numberOfLines={2}>
                  {def.description}
                </Text>

                <View style={styles.costRow}>
                  {hasCost ? (
                    Object.entries(def.baseCost).map(([resource, amount]) => (
                      <View key={resource} style={styles.costItem}>
                        <Text style={styles.costIcon}>{getResourceIcon(resource)}</Text>
                        <Text
                          style={[
                            styles.costAmount,
                            resources[resource as keyof typeof resources] < (amount as number) &&
                              styles.costInsufficient,
                          ]}
                        >
                          {amount}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.freeText}>Free</Text>
                  )}
                </View>
              </View>

              {def.outputResource && (
                <View style={styles.productionBadge}>
                  <Text style={styles.productionIcon}>
                    {getResourceIcon(def.outputResource)}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    width: '85%',
    maxWidth: 340,
    maxHeight: '70%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSizes.xl,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.round,
    backgroundColor: colors.cloudShadow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: fontSizes.lg,
    color: colors.textSecondary,
  },
  scrollView: {
    flexGrow: 0,
  },
  buildingCard: {
    flexDirection: 'row',
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    alignItems: 'center',
  },
  buildingCardDisabled: {
    opacity: 0.5,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cloudWhite,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  buildingIcon: {
    fontSize: 28,
  },
  infoContainer: {
    flex: 1,
  },
  buildingName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  buildingDescription: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  costItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  costIcon: {
    fontSize: 14,
  },
  costAmount: {
    fontSize: fontSizes.sm,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  costInsufficient: {
    color: colors.error,
  },
  freeText: {
    fontSize: fontSizes.sm,
    color: colors.success,
    fontWeight: '500',
  },
  productionBadge: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.round,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.sm,
  },
  productionIcon: {
    fontSize: 14,
  },
});

export default BuildingMenu;
