import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import {
  PRESTIGE_UPGRADES,
  PrestigeUpgradeId,
  getUpgradeCost,
  MIN_CITIZENS_TO_PRESTIGE,
} from '../../types';

const UPGRADE_ICONS: Record<PrestigeUpgradeId, string> = {
  productionBoost: '⚡',
  startingResources: '🎁',
  storageBoost: '📦',
  citizenBoost: '👥',
};

export const PrestigePanel: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const prestige = useGameStore(state => state.prestige);
  const citizens = useGameStore(state => state.citizens);
  const canPrestige = useGameStore(state => state.canPrestige);
  const getEssenceOnPrestige = useGameStore(state => state.getEssenceOnPrestige);
  const performPrestige = useGameStore(state => state.performPrestige);
  const buyPrestigeUpgrade = useGameStore(state => state.buyPrestigeUpgrade);
  const getProductionMultiplier = useGameStore(state => state.getProductionMultiplier);

  const essenceGain = getEssenceOnPrestige();
  const productionBonus = Math.round((getProductionMultiplier() - 1) * 100);

  const handlePrestige = () => {
    performPrestige();
    setShowConfirm(false);
    setShowModal(false);
  };

  const handleBuyUpgrade = (upgradeId: PrestigeUpgradeId) => {
    buyPrestigeUpgrade(upgradeId);
  };

  return (
    <>
      {/* Prestige Button in header area */}
      <TouchableOpacity
        style={styles.prestigeButton}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.prestigeButtonIcon}>✨</Text>
        <Text style={styles.prestigeButtonText}>
          {prestige.skyEssence > 0 ? prestige.skyEssence : 'Prestige'}
        </Text>
        {productionBonus > 0 && (
          <Text style={styles.bonusText}>+{productionBonus}%</Text>
        )}
      </TouchableOpacity>

      {/* Prestige Modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.header}>
              <Text style={styles.title}>✨ Sky Essence</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Current Stats */}
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{prestige.skyEssence}</Text>
                <Text style={styles.statLabel}>Essence</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{prestige.prestigeCount}</Text>
                <Text style={styles.statLabel}>Prestiges</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{Math.floor(citizens)}</Text>
                <Text style={styles.statLabel}>Citizens</Text>
              </View>
            </View>

            {/* Prestige Button */}
            <View style={styles.prestigeSection}>
              <Text style={styles.sectionTitle}>Ascend to the Higher Skies</Text>
              <Text style={styles.prestigeDesc}>
                Reset your progress to earn Sky Essence based on your citizens.
                Requires {MIN_CITIZENS_TO_PRESTIGE} citizens.
              </Text>

              <TouchableOpacity
                style={[
                  styles.ascendButton,
                  !canPrestige() && styles.ascendButtonDisabled,
                ]}
                onPress={() => setShowConfirm(true)}
                disabled={!canPrestige()}
              >
                <Text style={styles.ascendButtonText}>
                  {canPrestige()
                    ? `Ascend for +${essenceGain} ✨`
                    : `Need ${MIN_CITIZENS_TO_PRESTIGE - Math.floor(citizens)} more citizens`}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Upgrades */}
            <Text style={styles.sectionTitle}>Permanent Upgrades</Text>
            <ScrollView style={styles.upgradeList}>
              {(Object.keys(PRESTIGE_UPGRADES) as PrestigeUpgradeId[]).map(upgradeId => {
                const upgrade = PRESTIGE_UPGRADES[upgradeId];
                const level = prestige.upgrades[upgradeId];
                const cost = getUpgradeCost(upgrade, level);
                const canBuy = prestige.skyEssence >= cost && level < upgrade.maxLevel;
                const isMaxed = level >= upgrade.maxLevel;

                return (
                  <View key={upgradeId} style={styles.upgradeRow}>
                    <Text style={styles.upgradeIcon}>{UPGRADE_ICONS[upgradeId]}</Text>
                    <View style={styles.upgradeInfo}>
                      <Text style={styles.upgradeName}>{upgrade.name}</Text>
                      <Text style={styles.upgradeDesc}>{upgrade.description}</Text>
                      <Text style={styles.upgradeLevel}>
                        Level {level}/{upgrade.maxLevel}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.buyButton,
                        !canBuy && styles.buyButtonDisabled,
                        isMaxed && styles.buyButtonMaxed,
                      ]}
                      onPress={() => handleBuyUpgrade(upgradeId)}
                      disabled={!canBuy}
                    >
                      <Text style={styles.buyButtonText}>
                        {isMaxed ? 'MAX' : `${cost} ✨`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Confirmation Modal */}
      <Modal visible={showConfirm} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <Text style={styles.confirmTitle}>Ascend?</Text>
            <Text style={styles.confirmText}>
              You will lose all buildings, resources, islands, and citizens.
            </Text>
            <Text style={styles.confirmGain}>
              You will gain: +{essenceGain} ✨ Sky Essence
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowConfirm(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmButton}
                onPress={handlePrestige}
              >
                <Text style={styles.confirmButtonText}>Ascend ✨</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  // Floating button
  prestigeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderColor: '#FFD700',
    gap: spacing.xs,
  },
  prestigeButtonIcon: {
    fontSize: 16,
  },
  prestigeButtonText: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  bonusText: {
    fontSize: fontSizes.xs,
    color: colors.success,
    fontWeight: '600',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  closeBtn: {
    fontSize: 24,
    color: colors.textSecondary,
    padding: spacing.sm,
  },
  // Stats
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.lg,
  },
  statBox: {
    alignItems: 'center',
    backgroundColor: colors.cloudSoft,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    minWidth: 80,
  },
  statValue: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    color: '#FFD700',
  },
  statLabel: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  // Prestige section
  prestigeSection: {
    backgroundColor: colors.cloudSoft,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  prestigeDesc: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  ascendButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  ascendButtonDisabled: {
    backgroundColor: colors.inactive,
  },
  ascendButtonText: {
    fontSize: fontSizes.md,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  // Upgrades
  upgradeList: {
    maxHeight: 250,
  },
  upgradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cloudSoft,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  upgradeIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  upgradeInfo: {
    flex: 1,
  },
  upgradeName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  upgradeDesc: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  upgradeLevel: {
    fontSize: fontSizes.xs,
    color: colors.primary,
    marginTop: 2,
  },
  buyButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    minWidth: 60,
    alignItems: 'center',
  },
  buyButtonDisabled: {
    backgroundColor: colors.inactive,
  },
  buyButtonMaxed: {
    backgroundColor: colors.success,
  },
  buyButtonText: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  // Confirm modal
  confirmModal: {
    backgroundColor: colors.surface,
    margin: spacing.xl,
    padding: spacing.xl,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
  },
  confirmTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    marginBottom: spacing.md,
    color: colors.textPrimary,
  },
  confirmText: {
    fontSize: fontSizes.md,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  confirmGain: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: '#FFD700',
    marginBottom: spacing.lg,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cancelButton: {
    backgroundColor: colors.cloudShadow,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  cancelButtonText: {
    fontSize: fontSizes.md,
    color: colors.textPrimary,
  },
  confirmButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  confirmButtonText: {
    fontSize: fontSizes.md,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
});

export default PrestigePanel;
