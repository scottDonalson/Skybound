import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { ExpeditionId, ActiveExpedition, ArtifactId } from '../../types/expeditions';
import {
  EXPEDITION_DEFINITIONS,
  ARTIFACTS,
  ALL_EXPEDITION_IDS,
  formatExpeditionTime,
  calculateSuccessRate,
  calculateDuration,
} from '../../config/expeditions';

type TabType = 'available' | 'active';

export const ExpeditionPanel: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const [selectedTab, setSelectedTab] = useState<TabType>('available');
  const [citizenCounts, setCitizenCounts] = useState<Record<ExpeditionId, number>>({} as Record<ExpeditionId, number>);
  const [cooldownTimers, setCooldownTimers] = useState<Record<ExpeditionId, string>>({} as Record<ExpeditionId, string>);
  const [expeditionTimers, setExpeditionTimers] = useState<Record<string, string>>({});

  const expeditions = useGameStore(state => state.expeditions);
  const citizens = useGameStore(state => state.citizens);
  const startExpedition = useGameStore(state => state.startExpedition);
  const claimExpeditionReward = useGameStore(state => state.claimExpeditionReward);
  const expeditionNotification = useGameStore(state => state.expeditionNotification);
  const clearExpeditionNotification = useGameStore(state => state.clearExpeditionNotification);

  // Initialize citizen counts
  useEffect(() => {
    const initialCounts: Record<ExpeditionId, number> = {} as Record<ExpeditionId, number>;
    for (const id of ALL_EXPEDITION_IDS) {
      const def = EXPEDITION_DEFINITIONS[id];
      initialCounts[id] = def.minCitizens;
    }
    setCitizenCounts(initialCounts);
  }, []);

  // Update cooldown and expedition timers
  useEffect(() => {
    const updateTimers = () => {
      const now = Date.now();

      // Update cooldown timers
      const newCooldownTimers: Record<ExpeditionId, string> = {} as Record<ExpeditionId, string>;
      for (const id of ALL_EXPEDITION_IDS) {
        const cooldownEnd = expeditions.expeditionCooldowns[id] || 0;
        if (now < cooldownEnd) {
          newCooldownTimers[id] = formatExpeditionTime(cooldownEnd - now);
        } else {
          newCooldownTimers[id] = '';
        }
      }
      setCooldownTimers(newCooldownTimers);

      // Update expedition timers
      const newExpeditionTimers: Record<string, string> = {};
      for (const exp of expeditions.activeExpeditions) {
        const remaining = Math.max(0, exp.arrivalTime - now);
        newExpeditionTimers[exp.id] = formatExpeditionTime(remaining);
      }
      setExpeditionTimers(newExpeditionTimers);
    };

    updateTimers();
    const interval = setInterval(updateTimers, 1000);
    return () => clearInterval(interval);
  }, [expeditions.expeditionCooldowns, expeditions.activeExpeditions]);

  // Clear notification when modal opens
  useEffect(() => {
    if (showModal && expeditionNotification) {
      clearExpeditionNotification();
    }
  }, [showModal, expeditionNotification, clearExpeditionNotification]);

  const handleStartExpedition = (expeditionId: ExpeditionId) => {
    const count = citizenCounts[expeditionId] || EXPEDITION_DEFINITIONS[expeditionId].minCitizens;
    startExpedition(expeditionId, count);
  };

  const handleCitizenChange = (expeditionId: ExpeditionId, delta: number) => {
    const def = EXPEDITION_DEFINITIONS[expeditionId];
    const current = citizenCounts[expeditionId] || def.minCitizens;
    const newCount = Math.max(def.minCitizens, Math.min(def.maxCitizens, current + delta));
    setCitizenCounts({ ...citizenCounts, [expeditionId]: newCount });
  };

  const getSuccessRateDisplay = (expeditionId: ExpeditionId) => {
    const def = EXPEDITION_DEFINITIONS[expeditionId];
    const rate = calculateSuccessRate(def, expeditions.artifacts);
    return `${Math.round(rate * 100)}%`;
  };

  const getDurationDisplay = (expeditionId: ExpeditionId) => {
    const def = EXPEDITION_DEFINITIONS[expeditionId];
    const duration = calculateDuration(def, expeditions.artifacts);
    return formatExpeditionTime(duration);
  };

  const renderExpeditionOption = (expeditionId: ExpeditionId) => {
    const def = EXPEDITION_DEFINITIONS[expeditionId];
    const cooldown = cooldownTimers[expeditionId];
    const isOnCooldown = !!cooldown;
    const citizenCount = citizenCounts[expeditionId] || def.minCitizens;
    const canAfford = citizens >= citizenCount;
    const hasSlot = expeditions.activeExpeditions.length < expeditions.maxSlots;
    const canStart = !isOnCooldown && canAfford && hasSlot;

    return (
      <View key={expeditionId} style={[styles.expeditionItem, isOnCooldown && styles.expeditionOnCooldown]}>
        <View style={styles.expeditionHeader}>
          <Text style={styles.expeditionIcon}>{def.icon}</Text>
          <View style={styles.expeditionInfo}>
            <Text style={styles.expeditionName}>{def.name}</Text>
            <Text style={styles.expeditionDesc}>{def.description}</Text>
          </View>
        </View>

        <View style={styles.expeditionStats}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Duration</Text>
            <Text style={styles.statValue}>{getDurationDisplay(expeditionId)}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Success</Text>
            <Text style={styles.statValue}>{getSuccessRateDisplay(expeditionId)}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Citizens</Text>
            <Text style={styles.statValue}>{def.minCitizens}-{def.maxCitizens}</Text>
          </View>
        </View>

        {isOnCooldown ? (
          <View style={styles.cooldownBanner}>
            <Text style={styles.cooldownText}>Cooldown: {cooldown}</Text>
          </View>
        ) : (
          <View style={styles.launchSection}>
            <View style={styles.citizenSelector}>
              <TouchableOpacity
                style={styles.citizenButton}
                onPress={() => handleCitizenChange(expeditionId, -1)}
                disabled={citizenCount <= def.minCitizens}
              >
                <Text style={styles.citizenButtonText}>-</Text>
              </TouchableOpacity>
              <Text style={[styles.citizenCount, !canAfford && styles.citizenCountInsufficient]}>
                {citizenCount} / {Math.floor(citizens)}
              </Text>
              <TouchableOpacity
                style={styles.citizenButton}
                onPress={() => handleCitizenChange(expeditionId, 1)}
                disabled={citizenCount >= def.maxCitizens || citizenCount >= citizens}
              >
                <Text style={styles.citizenButtonText}>+</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.launchButton, !canStart && styles.launchButtonDisabled]}
              onPress={() => handleStartExpedition(expeditionId)}
              disabled={!canStart}
            >
              <Text style={[styles.launchButtonText, !canStart && styles.launchButtonTextDisabled]}>
                {!hasSlot ? 'No Slot' : !canAfford ? 'Need Citizens' : 'Launch'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderActiveExpedition = (expedition: ActiveExpedition) => {
    const def = EXPEDITION_DEFINITIONS[expedition.definitionId];
    const timer = expeditionTimers[expedition.id] || '0:00';
    const progress = 1 - (expedition.arrivalTime - Date.now()) / (expedition.arrivalTime - expedition.departureTime);

    return (
      <View key={expedition.id} style={styles.activeExpedition}>
        <View style={styles.activeHeader}>
          <Text style={styles.activeIcon}>{def.icon}</Text>
          <View style={styles.activeInfo}>
            <Text style={styles.activeName}>{def.name}</Text>
            <Text style={styles.activeCitizens}>{expedition.citizensSent} citizens exploring</Text>
          </View>
          <Text style={styles.activeTimer}>{timer}</Text>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${Math.min(100, progress * 100)}%` }]} />
        </View>
      </View>
    );
  };

  const renderCompletedExpedition = (expedition: ActiveExpedition) => {
    const def = EXPEDITION_DEFINITIONS[expedition.definitionId];
    const isSuccess = expedition.status === 'completed';

    return (
      <View key={expedition.id} style={[styles.completedExpedition, isSuccess ? styles.completedSuccess : styles.completedFailed]}>
        <View style={styles.completedHeader}>
          <Text style={styles.completedIcon}>{def.icon}</Text>
          <View style={styles.completedInfo}>
            <Text style={styles.completedName}>{def.name}</Text>
            <Text style={[styles.completedStatus, isSuccess ? styles.statusSuccess : styles.statusFailed]}>
              {isSuccess ? 'Success!' : 'Failed'}
            </Text>
          </View>
        </View>

        {isSuccess && expedition.rewards && (
          <View style={styles.rewardsSection}>
            {expedition.rewards.resources && Object.entries(expedition.rewards.resources).map(([resource, amount]) => (
              amount ? (
                <Text key={resource} style={styles.rewardText}>
                  +{amount} {resource}
                </Text>
              ) : null
            ))}
            {expedition.rewards.essence && (
              <Text style={styles.rewardText}>+{expedition.rewards.essence} essence</Text>
            )}
            {expedition.rewards.artifact && (
              <Text style={styles.artifactReward}>
                {ARTIFACTS[expedition.rewards.artifact].icon} Found: {ARTIFACTS[expedition.rewards.artifact].name}!
              </Text>
            )}
          </View>
        )}

        <TouchableOpacity
          style={styles.claimButton}
          onPress={() => claimExpeditionReward(expedition.id)}
        >
          <Text style={styles.claimButtonText}>
            {isSuccess ? 'Claim Rewards' : 'Dismiss'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderArtifacts = () => {
    return (
      <View style={styles.artifactsSection}>
        <Text style={styles.artifactsTitle}>Artifacts Collected</Text>
        <View style={styles.artifactsList}>
          {(Object.keys(ARTIFACTS) as ArtifactId[]).map(artifactId => {
            const artifact = ARTIFACTS[artifactId];
            const owned = expeditions.artifacts.includes(artifactId);
            return (
              <View key={artifactId} style={[styles.artifactItem, !owned && styles.artifactLocked]}>
                <Text style={styles.artifactIcon}>{artifact.icon}</Text>
                <View style={styles.artifactInfo}>
                  <Text style={[styles.artifactName, !owned && styles.artifactNameLocked]}>
                    {owned ? artifact.name : '???'}
                  </Text>
                  <Text style={[styles.artifactEffect, !owned && styles.artifactEffectLocked]}>
                    {owned ? artifact.description : 'Discover on expeditions'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const activeCount = expeditions.activeExpeditions.length;
  const completedCount = expeditions.completedExpeditions.length;
  const hasNotification = completedCount > 0 || expeditionNotification;

  return (
    <>
      {/* Expedition button in header */}
      <TouchableOpacity
        style={[styles.headerButton, activeCount > 0 && styles.headerButtonActive]}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.headerIcon}>🧭</Text>
        {activeCount > 0 ? (
          <View style={styles.expeditionBadge}>
            <Text style={styles.badgeText}>{activeCount}</Text>
          </View>
        ) : (
          <Text style={styles.headerText}>Explore</Text>
        )}
        {hasNotification && (
          <View style={styles.notificationDot} />
        )}
      </TouchableOpacity>

      {/* Expedition modal */}
      <Modal visible={showModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🧭 Expeditions</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.slotsInfo}>
              <Text style={styles.slotsText}>
                Slots: {activeCount}/{expeditions.maxSlots}
              </Text>
              <Text style={styles.citizensText}>
                👥 {Math.floor(citizens)} citizens available
              </Text>
            </View>

            {/* Tab selector */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tab, selectedTab === 'available' && styles.tabActive]}
                onPress={() => setSelectedTab('available')}
              >
                <Text style={[styles.tabText, selectedTab === 'available' && styles.tabTextActive]}>
                  Available
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, selectedTab === 'active' && styles.tabActive]}
                onPress={() => setSelectedTab('active')}
              >
                <Text style={[styles.tabText, selectedTab === 'active' && styles.tabTextActive]}>
                  Active
                </Text>
                {(activeCount > 0 || completedCount > 0) && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{activeCount + completedCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contentArea}>
              {selectedTab === 'available' ? (
                <View style={styles.expeditionList}>
                  {ALL_EXPEDITION_IDS.map(id => renderExpeditionOption(id))}
                  {renderArtifacts()}
                </View>
              ) : (
                <View style={styles.activeList}>
                  {completedCount > 0 && (
                    <View style={styles.completedSection}>
                      <Text style={styles.sectionTitle}>Completed</Text>
                      {expeditions.completedExpeditions.map(exp => renderCompletedExpedition(exp))}
                    </View>
                  )}

                  {activeCount > 0 && (
                    <View style={styles.activeSection}>
                      <Text style={styles.sectionTitle}>In Progress</Text>
                      {expeditions.activeExpeditions.map(exp => renderActiveExpedition(exp))}
                    </View>
                  )}

                  {activeCount === 0 && completedCount === 0 && (
                    <View style={styles.noExpeditions}>
                      <Text style={styles.noExpeditionsIcon}>🧭</Text>
                      <Text style={styles.noExpeditionsText}>
                        No active expeditions.
                      </Text>
                      <Text style={styles.noExpeditionsHint}>
                        Send citizens to explore the skies!
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>

            <Text style={styles.tip}>
              {selectedTab === 'available'
                ? 'More citizens = better rewards (diminishing returns)'
                : 'Citizens return after expedition completes'}
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: '#9C27B0',
  },
  headerButtonActive: {
    backgroundColor: '#f3e5f5',
    borderColor: '#7B1FA2',
  },
  headerIcon: {
    fontSize: 18,
    marginRight: spacing.xs,
  },
  headerText: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#7B1FA2',
  },
  expeditionBadge: {
    backgroundColor: '#9C27B0',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: spacing.xs,
  },
  badgeText: {
    color: 'white',
    fontSize: fontSizes.xs,
    fontWeight: 'bold',
  },
  notificationDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E91E63',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    width: '90%',
    maxWidth: 500,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  modalTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  closeButton: {
    fontSize: 24,
    color: colors.textSecondary,
    padding: spacing.xs,
  },
  slotsInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f3e5f5',
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  slotsText: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#7B1FA2',
  },
  citizensText: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  tabContainer: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cloudSoft,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tabActive: {
    backgroundColor: '#f3e5f5',
    borderColor: '#9C27B0',
  },
  tabText: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#7B1FA2',
  },
  tabBadge: {
    backgroundColor: '#9C27B0',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: spacing.xs,
  },
  tabBadgeText: {
    color: 'white',
    fontSize: fontSizes.xs,
    fontWeight: 'bold',
  },
  contentArea: {
    maxHeight: 420,
  },
  expeditionList: {
    gap: spacing.md,
  },
  expeditionItem: {
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  expeditionOnCooldown: {
    opacity: 0.6,
    backgroundColor: '#f5f5f5',
  },
  expeditionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  expeditionIcon: {
    fontSize: 28,
    marginRight: spacing.sm,
  },
  expeditionInfo: {
    flex: 1,
  },
  expeditionName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  expeditionDesc: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  expeditionStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  statValue: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  cooldownBanner: {
    backgroundColor: '#ffcc80',
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  cooldownText: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#e65100',
  },
  launchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  citizenSelector: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  citizenButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#9C27B0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  citizenButtonText: {
    color: 'white',
    fontSize: fontSizes.lg,
    fontWeight: 'bold',
  },
  citizenCount: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
    minWidth: 60,
    textAlign: 'center',
  },
  citizenCountInsufficient: {
    color: '#f44336',
  },
  launchButton: {
    backgroundColor: '#9C27B0',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
  },
  launchButtonDisabled: {
    backgroundColor: '#e0e0e0',
  },
  launchButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: fontSizes.sm,
  },
  launchButtonTextDisabled: {
    color: '#9e9e9e',
  },
  activeList: {
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  completedSection: {
    marginBottom: spacing.md,
  },
  activeSection: {
    marginBottom: spacing.md,
  },
  activeExpedition: {
    backgroundColor: '#f3e5f5',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  activeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  activeIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  activeInfo: {
    flex: 1,
  },
  activeName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  activeCitizens: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  activeTimer: {
    fontSize: fontSizes.lg,
    fontWeight: 'bold',
    color: '#7B1FA2',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#9C27B0',
    borderRadius: 4,
  },
  completedExpedition: {
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
  },
  completedSuccess: {
    backgroundColor: '#e8f5e9',
    borderColor: '#4CAF50',
  },
  completedFailed: {
    backgroundColor: '#ffebee',
    borderColor: '#f44336',
  },
  completedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  completedIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  completedInfo: {
    flex: 1,
  },
  completedName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  completedStatus: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
  },
  statusSuccess: {
    color: '#4CAF50',
  },
  statusFailed: {
    color: '#f44336',
  },
  rewardsSection: {
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  rewardText: {
    fontSize: fontSizes.sm,
    color: '#4CAF50',
    marginBottom: 2,
  },
  artifactReward: {
    fontSize: fontSizes.sm,
    fontWeight: 'bold',
    color: '#9C27B0',
    marginTop: spacing.xs,
  },
  claimButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  claimButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: fontSizes.sm,
  },
  noExpeditions: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  noExpeditionsIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
    opacity: 0.5,
  },
  noExpeditionsText: {
    fontSize: fontSizes.md,
    color: colors.textSecondary,
  },
  noExpeditionsHint: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  artifactsSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  artifactsTitle: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  artifactsList: {
    gap: spacing.sm,
  },
  artifactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3e5f5',
    borderRadius: borderRadius.md,
    padding: spacing.sm,
  },
  artifactLocked: {
    backgroundColor: '#f5f5f5',
    opacity: 0.7,
  },
  artifactIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  artifactInfo: {
    flex: 1,
  },
  artifactName: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#7B1FA2',
  },
  artifactNameLocked: {
    color: colors.textSecondary,
  },
  artifactEffect: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  artifactEffectLocked: {
    fontStyle: 'italic',
  },
  tip: {
    textAlign: 'center',
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

export default ExpeditionPanel;
