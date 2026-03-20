import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal } from 'react-native';
import { useGameStore } from '../../stores';
import { colors, resourceColors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { BUILDINGS } from '../../config/buildings';
import { LEVEL_MULTIPLIERS } from '../../types';

// Resource tooltip info
const RESOURCE_INFO: Record<string, { name: string; description: string; producedBy: string; usedBy: string }> = {
  cloudWisps: {
    name: 'Cloud Wisps',
    description: 'Ethereal wisps gathered from the sky. The basic currency of the floating islands.',
    producedBy: 'Wisp Collector',
    usedBy: 'Condenser, building costs',
  },
  freshWater: {
    name: 'Fresh Water',
    description: 'Pure water condensed from cloud wisps. Essential for sustaining life.',
    producedBy: 'Condenser (from Wisps)',
    usedBy: 'Dwelling (for Citizens)',
  },
  skyOre: {
    name: 'Sky Ore',
    description: 'Rare metallic ore found in floating rocks. Used for advanced construction.',
    producedBy: 'Ore Collector',
    usedBy: 'Smelter',
  },
  metalIngots: {
    name: 'Metal Ingots',
    description: 'Refined metal bars smelted from sky ore. Required for advanced buildings.',
    producedBy: 'Smelter (from Sky Ore)',
    usedBy: 'Airship Dock',
  },
  cloudCotton: {
    name: 'Cloud Cotton',
    description: 'Soft cotton that grows in the sky. Used for making cloth.',
    producedBy: 'Cotton Field',
    usedBy: 'Loom',
  },
  cloth: {
    name: 'Cloth',
    description: 'Woven fabric from cloud cotton. A luxury good.',
    producedBy: 'Loom (from Cotton)',
    usedBy: 'Future upgrades',
  },
  skyBerries: {
    name: 'Sky Berries',
    description: 'Nutritious berries grown in the sky. Fed dwellings produce citizens 2x faster!',
    producedBy: 'Sky Garden (Farm)',
    usedBy: 'Feeding Dwellings',
  },
  citizens: {
    name: 'Citizens',
    description: 'People living in your sky settlement. More citizens = more prestige when ascending!',
    producedBy: 'Dwelling (consumes Water)',
    usedBy: 'Prestige (50+ to ascend)',
  },
};

interface TooltipProps {
  visible: boolean;
  resourceKey: string;
  value: number;
  cap: number;
  rate: number;
  onClose: () => void;
}

const ResourceTooltip: React.FC<TooltipProps> = ({ visible, resourceKey, value, cap, rate, onClose }) => {
  const info = RESOURCE_INFO[resourceKey];
  if (!visible || !info) return null;

  const rateText = rate >= 0 ? `+${rate.toFixed(2)}` : rate.toFixed(2);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity style={styles.tooltipOverlay} onPress={onClose} activeOpacity={1}>
        <View style={styles.tooltip}>
          <Text style={styles.tooltipTitle}>{info.name}</Text>
          <Text style={styles.tooltipDesc}>{info.description}</Text>

          <View style={styles.tooltipDivider} />

          <View style={styles.tooltipRow}>
            <Text style={styles.tooltipLabel}>Current:</Text>
            <Text style={styles.tooltipValue}>
              {Math.floor(value)}{cap ? ` / ${cap}` : ''}
            </Text>
          </View>

          {rate !== 0 && (
            <View style={styles.tooltipRow}>
              <Text style={styles.tooltipLabel}>Rate:</Text>
              <Text style={[styles.tooltipValue, rate > 0 ? styles.positiveRate : styles.negativeRateText]}>
                {rateText}/s
              </Text>
            </View>
          )}

          <View style={styles.tooltipDivider} />

          <View style={styles.tooltipRow}>
            <Text style={styles.tooltipLabel}>Produced by:</Text>
            <Text style={styles.tooltipValue}>{info.producedBy}</Text>
          </View>

          <View style={styles.tooltipRow}>
            <Text style={styles.tooltipLabel}>Used by:</Text>
            <Text style={styles.tooltipValue}>{info.usedBy}</Text>
          </View>

          <Text style={styles.tooltipHint}>Tap anywhere to close</Text>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

interface ResourceItemProps {
  icon: string;
  name: string;
  resourceKey: string;
  value: number;
  cap: number;
  rate: number;
  color: string;
  compact?: boolean;
  onPress: () => void;
}

const ResourceItem: React.FC<ResourceItemProps> = ({
  icon, name, resourceKey, value, cap, rate, color, compact, onPress
}) => {
  const percentage = Math.min((value / cap) * 100, 100);
  const rateText = rate >= 0 ? `+${rate.toFixed(1)}` : rate.toFixed(1);
  const isFull = value >= cap * 0.95;
  const isNearFull = value >= cap * 0.8 && !isFull;

  if (compact) {
    return (
      <TouchableOpacity
        style={[styles.compactItem, isFull && styles.compactItemFull]}
        onPress={onPress}
      >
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
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={styles.resourceItem} onPress={onPress}>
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
    </TouchableOpacity>
  );
};

export const ResourceBar: React.FC = () => {
  const [tooltipData, setTooltipData] = useState<{
    visible: boolean;
    resourceKey: string;
    value: number;
    cap: number;
    rate: number;
  }>({ visible: false, resourceKey: '', value: 0, cap: 0, rate: 0 });

  const resources = useGameStore(state => state.resources);
  const resourceCaps = useGameStore(state => state.resourceCaps);
  const citizens = useGameStore(state => state.citizens);
  const buildings = useGameStore(state => state.buildings);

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
    let berryProduction = 0;

    // V0.4: Calculate farm coverage for dwelling boost
    const farms = buildings.filter(b => b.type === 'farm' && b.isProducing);
    const dwellings = buildings.filter(b => b.type === 'dwelling' && b.isProducing);
    let totalFarmCoverage = farms.reduce((sum, f) => {
      const coverage = f.level === 5 ? 6 : f.level;
      return sum + coverage;
    }, 0);
    const fedDwellingCount = Math.min(totalFarmCoverage, dwellings.length);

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
            // V0.4: Check if this dwelling is fed (first N dwellings are fed)
            const dwellingIndex = dwellings.findIndex(d => d.id === building.id);
            const isFed = dwellingIndex < fedDwellingCount;
            const foodMultiplier = isFed ? 2.0 : 1.0;
            citizenProduction += def.baseProduction * multiplier * foodMultiplier;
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
        case 'farm':
          berryProduction += def.baseProduction * multiplier;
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
      berries: berryProduction,
    };
  }, [buildings]);

  const hasV02Resources =
    resources.skyOre > 0 ||
    resources.metalIngots > 0 ||
    resources.cloudCotton > 0 ||
    resources.cloth > 0 ||
    resources.skyBerries > 0 ||
    buildings.some(b => ['oreCollector', 'smelter', 'cottonField', 'loom', 'airshipDock', 'farm'].includes(b.type));

  const showTooltip = (resourceKey: string, value: number, cap: number, rate: number) => {
    setTooltipData({ visible: true, resourceKey, value, cap, rate });
  };

  const hideTooltip = () => {
    setTooltipData(prev => ({ ...prev, visible: false }));
  };

  return (
    <View style={styles.container}>
      {/* Primary resources row */}
      <View style={styles.resourcesRow}>
        <ResourceItem
          icon="☁️"
          name="Cloud Wisps"
          resourceKey="cloudWisps"
          value={resources.cloudWisps}
          cap={resourceCaps.cloudWisps}
          rate={rates.wisps}
          color={colors.wisp}
          onPress={() => showTooltip('cloudWisps', resources.cloudWisps, resourceCaps.cloudWisps, rates.wisps)}
        />
        <ResourceItem
          icon="💧"
          name="Fresh Water"
          resourceKey="freshWater"
          value={resources.freshWater}
          cap={resourceCaps.freshWater}
          rate={rates.water}
          color={colors.water}
          onPress={() => showTooltip('freshWater', resources.freshWater, resourceCaps.freshWater, rates.water)}
        />
      </View>

      {/* V0.2 resources row */}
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
            resourceKey="skyOre"
            value={resources.skyOre}
            cap={resourceCaps.skyOre}
            rate={rates.ore}
            color={resourceColors.skyOre}
            compact
            onPress={() => showTooltip('skyOre', resources.skyOre, resourceCaps.skyOre, rates.ore)}
          />
          <ResourceItem
            icon="🔩"
            name="Metal"
            resourceKey="metalIngots"
            value={resources.metalIngots}
            cap={resourceCaps.metalIngots}
            rate={rates.ingots}
            color={resourceColors.metalIngots}
            compact
            onPress={() => showTooltip('metalIngots', resources.metalIngots, resourceCaps.metalIngots, rates.ingots)}
          />
          <ResourceItem
            icon="🌸"
            name="Cotton"
            resourceKey="cloudCotton"
            value={resources.cloudCotton}
            cap={resourceCaps.cloudCotton}
            rate={rates.cotton}
            color={resourceColors.cloudCotton}
            compact
            onPress={() => showTooltip('cloudCotton', resources.cloudCotton, resourceCaps.cloudCotton, rates.cotton)}
          />
          <ResourceItem
            icon="🧵"
            name="Cloth"
            resourceKey="cloth"
            value={resources.cloth}
            cap={resourceCaps.cloth}
            rate={rates.cloth}
            color={resourceColors.cloth}
            compact
            onPress={() => showTooltip('cloth', resources.cloth, resourceCaps.cloth, rates.cloth)}
          />
          <ResourceItem
            icon="🫐"
            name="Berries"
            resourceKey="skyBerries"
            value={resources.skyBerries}
            cap={resourceCaps.skyBerries}
            rate={rates.berries}
            color={resourceColors.skyBerries || '#8B5CF6'}
            compact
            onPress={() => showTooltip('skyBerries', resources.skyBerries, resourceCaps.skyBerries, rates.berries)}
          />
        </ScrollView>
      )}

      {/* Citizens row */}
      <TouchableOpacity
        style={styles.citizenRow}
        onPress={() => showTooltip('citizens', citizens, 0, rates.citizens)}
      >
        <Text style={styles.citizenIcon}>👥</Text>
        <Text style={styles.citizenText}>
          {Math.floor(citizens)} Citizens
        </Text>
        {rates.citizens > 0 && (
          <Text style={styles.citizenRate}>
            +{rates.citizens.toFixed(2)}/s
          </Text>
        )}
      </TouchableOpacity>

      {/* Tooltip */}
      <ResourceTooltip
        visible={tooltipData.visible}
        resourceKey={tooltipData.resourceKey}
        value={tooltipData.value}
        cap={tooltipData.cap}
        rate={tooltipData.rate}
        onClose={hideTooltip}
      />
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
  // Tooltip styles
  tooltipOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  tooltip: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 320,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  tooltipTitle: {
    fontSize: fontSizes.lg,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  tooltipDesc: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  tooltipDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  tooltipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  tooltipLabel: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  tooltipValue: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'right',
    flex: 1,
    marginLeft: spacing.sm,
  },
  positiveRate: {
    color: colors.success,
  },
  negativeRateText: {
    color: colors.error,
  },
  tooltipHint: {
    fontSize: fontSizes.xs,
    color: colors.inactive,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});

export default ResourceBar;
