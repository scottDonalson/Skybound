import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useGameStore } from '../../stores';
import { colors, resourceColors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { BUILDINGS } from '../../config/buildings';
import { LEVEL_MULTIPLIERS, ResourceType } from '../../types';

interface ResourceItemProps {
  icon: string;
  name: string;
  value: number;
  cap: number;
  rate: number;
  color: string;
  compact?: boolean;
}

const ResourceItem: React.FC<ResourceItemProps> = ({ icon, name, value, cap, rate, color, compact }) => {
  const percentage = Math.min((value / cap) * 100, 100);
  const rateText = rate >= 0 ? `+${rate.toFixed(1)}` : rate.toFixed(1);
  const isFull = value >= cap * 0.95; // 95% or more = full
  const isNearFull = value >= cap * 0.8 && !isFull; // 80-95% = near full

  if (compact) {
    return (
      <View style={[styles.compactItem, isFull && styles.compactItemFull]}>
        <Text style={styles.compactIcon}>{icon}</Text>
        <Text style={[styles.compactValue, isFull && styles.fullText]}>
          {Math.floor(value)}
        </Text>
        {isFull ? (
          <Text style={styles.fullIndicator}>FULL</Text>
        ) : rate !== 0 ? (
          <Text style={[styles.compactRate, rate < 0 && styles.negativeRate]}>
            {rateText}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.resourceItem}>
      <View style={styles.resourceHeader}>
        <Text style={styles.icon}>{icon}</Text>
        {isFull ? (
          <Text style={styles.fullBadge}>FULL</Text>
        ) : (
          <Text style={[styles.rateText, rate < 0 && styles.negativeRate]}>
            {rateText}/s
          </Text>
        )}
      </View>
      <View style={styles.resourceInfo}>
        <View style={[
          styles.progressBarContainer,
          isFull && styles.progressBarFull,
          isNearFull && styles.progressBarNearFull,
        ]}>
          <View
            style={[
              styles.progressBar,
              { width: `${percentage}%`, backgroundColor: isFull ? colors.warning : color },
            ]}
          />
        </View>
        <Text style={[styles.resourceText, isFull && styles.fullText]}>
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

  // Calculate production rates for all resources
  const rates = useMemo(() => {
    let wispProduction = 0;
    let wispConsumption = 0;
    let waterProduction = 0;
    let waterConsumption = 0;
    let citizenProduction = 0;
    let oreProduction = 0;
    let oreConsumption = 0;
    let ingotProduction = 0;
    let cottonProduction = 0;
    let cottonConsumption = 0;
    let clothProduction = 0;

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
        case 'oreCollector':
          oreProduction += def.baseProduction * multiplier;
          break;
        case 'smelter':
          if (def.inputAmount && def.outputAmount) {
            oreConsumption += def.inputAmount * 0.25;
            ingotProduction += def.outputAmount * multiplier * 0.25;
          }
          break;
        case 'cottonField':
          cottonProduction += def.baseProduction * multiplier;
          break;
        case 'loom':
          if (def.inputAmount && def.outputAmount) {
            cottonConsumption += def.inputAmount * 0.25;
            clothProduction += def.outputAmount * multiplier * 0.25;
          }
          break;
      }
    });

    return {
      wisps: wispProduction - wispConsumption,
      water: waterProduction - waterConsumption,
      citizens: citizenProduction,
      ore: oreProduction - oreConsumption,
      ingots: ingotProduction,
      cotton: cottonProduction - cottonConsumption,
      cloth: clothProduction,
    };
  }, [buildings]);

  // Check if we have any V0.2 resources or buildings
  const hasV02Resources =
    resources.skyOre > 0 ||
    resources.metalIngots > 0 ||
    resources.cloudCotton > 0 ||
    resources.cloth > 0 ||
    buildings.some(b => ['oreCollector', 'smelter', 'cottonField', 'loom', 'airshipDock'].includes(b.type));

  return (
    <View style={styles.container}>
      {/* Primary resources row */}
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

      {/* V0.2 resources row - only show if relevant */}
      {hasV02Resources && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.v02Row}
          contentContainerStyle={styles.v02RowContent}
        >
          <ResourceItem
            icon="🪨"
            name="Sky Ore"
            value={resources.skyOre}
            cap={resourceCaps.skyOre}
            rate={rates.ore}
            color={resourceColors.skyOre}
            compact
          />
          <ResourceItem
            icon="🔩"
            name="Metal"
            value={resources.metalIngots}
            cap={resourceCaps.metalIngots}
            rate={rates.ingots}
            color={resourceColors.metalIngots}
            compact
          />
          <ResourceItem
            icon="🌸"
            name="Cotton"
            value={resources.cloudCotton}
            cap={resourceCaps.cloudCotton}
            rate={rates.cotton}
            color={resourceColors.cloudCotton}
            compact
          />
          <ResourceItem
            icon="🧵"
            name="Cloth"
            value={resources.cloth}
            cap={resourceCaps.cloth}
            rate={rates.cloth}
            color={resourceColors.cloth}
            compact
          />
        </ScrollView>
      )}

      {/* Citizens row */}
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
  v02Row: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  v02RowContent: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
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
  // Full/near-full indicators
  progressBarFull: {
    borderWidth: 1,
    borderColor: colors.warning,
  },
  progressBarNearFull: {
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  fullBadge: {
    fontSize: fontSizes.xs,
    color: colors.warning,
    fontWeight: '700',
  },
  fullText: {
    color: colors.warning,
  },
  fullIndicator: {
    fontSize: 8,
    color: colors.warning,
    fontWeight: '700',
  },
  // Compact style for V0.2 resources
  compactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cloudSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
    gap: spacing.xs,
  },
  compactItemFull: {
    backgroundColor: colors.warning + '20',
    borderWidth: 1,
    borderColor: colors.warning,
  },
  compactIcon: {
    fontSize: 14,
  },
  compactValue: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  compactRate: {
    fontSize: fontSizes.xs,
    color: colors.success,
  },
  // Citizen row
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
