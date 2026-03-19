import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { BUILDINGS } from '../../config/buildings';
import { LEVEL_MULTIPLIERS } from '../../types';

interface ResourceItemProps {
  icon: string;
  name: string;
  value: number;
  cap: number;
  rate: number;
  color: string;
}

const ResourceItem: React.FC<ResourceItemProps> = ({ icon, name, value, cap, rate, color }) => {
  const percentage = Math.min((value / cap) * 100, 100);
  const rateText = rate >= 0 ? `+${rate.toFixed(1)}` : rate.toFixed(1);

  return (
    <View style={styles.resourceItem}>
      <View style={styles.resourceHeader}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={[styles.rateText, rate < 0 && styles.negativeRate]}>
          {rateText}/s
        </Text>
      </View>
      <View style={styles.resourceInfo}>
        <View style={styles.progressBarContainer}>
          <View
            style={[
              styles.progressBar,
              { width: `${percentage}%`, backgroundColor: color },
            ]}
          />
        </View>
        <Text style={styles.resourceText}>
          {Math.floor(value)} / {cap}
        </Text>
      </View>
    </View>
  );
};

export const ResourceBar: React.FC = () => {
  const resources = useGameStore(state => state.resources);
  const resourceCaps = useGameStore(state => state.resourceCaps);
  const citizens = useGameStore(state => state.citizens);
  const buildings = useGameStore(state => state.buildings);

  // Calculate production rates
  const rates = useMemo(() => {
    let wispProduction = 0;
    let wispConsumption = 0;
    let waterProduction = 0;
    let waterConsumption = 0;
    let citizenProduction = 0;

    buildings.forEach(building => {
      if (!building.isProducing) return;

      const multiplier = LEVEL_MULTIPLIERS[building.level] || 1;
      const def = BUILDINGS[building.type];

      switch (building.type) {
        case 'wispCollector':
          wispProduction += def.baseProduction * multiplier;
          break;
        case 'condenser':
          if (def.inputAmount && def.outputAmount) {
            // Assuming ~50% uptime based on resource availability
            wispConsumption += def.inputAmount * 0.5;
            waterProduction += def.outputAmount * multiplier * 0.5;
          }
          break;
        case 'dwelling':
          if (def.inputAmount) {
            waterConsumption += def.inputAmount * 0.1;
            citizenProduction += def.baseProduction * multiplier;
          }
          break;
      }
    });

    return {
      wisps: wispProduction - wispConsumption,
      water: waterProduction - waterConsumption,
      citizens: citizenProduction,
    };
  }, [buildings]);

  return (
    <View style={styles.container}>
      <View style={styles.resourcesRow}>
        <ResourceItem
          icon="☁️"
          name="Cloud Wisps"
          value={resources.cloudWisps}
          cap={resourceCaps.cloudWisps}
          rate={rates.wisps}
          color={colors.wisp}
        />
        <ResourceItem
          icon="💧"
          name="Fresh Water"
          value={resources.freshWater}
          cap={resourceCaps.freshWater}
          rate={rates.water}
          color={colors.water}
        />
      </View>
      <View style={styles.citizenRow}>
        <Text style={styles.citizenIcon}>👥</Text>
        <Text style={styles.citizenText}>
          {Math.floor(citizens)} Citizens
        </Text>
        {rates.citizens > 0 && (
          <Text style={styles.citizenRate}>
            +{rates.citizens.toFixed(2)}/s
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  resourcesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: spacing.lg,
  },
  resourceItem: {
    flex: 1,
  },
  resourceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  icon: {
    fontSize: 20,
  },
  rateText: {
    fontSize: fontSizes.xs,
    color: colors.success,
    fontWeight: '500',
  },
  negativeRate: {
    color: colors.error,
  },
  resourceInfo: {
    flex: 1,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: colors.cloudShadow,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: borderRadius.sm,
  },
  resourceText: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  citizenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  citizenIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  citizenText: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  citizenRate: {
    fontSize: fontSizes.xs,
    color: colors.success,
    marginLeft: spacing.sm,
  },
});

export default ResourceBar;
