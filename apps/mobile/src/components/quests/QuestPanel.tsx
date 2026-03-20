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
import { ActiveQuest } from '../../types';
import {
  getQuestDefinition,
  getTimeUntilDailyReset,
  getTimeUntilWeeklyReset,
  formatTimeRemaining,
} from '../../config/quests';

export const QuestPanel: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const [selectedTab, setSelectedTab] = useState<'daily' | 'weekly'>('daily');
  const [dailyTimer, setDailyTimer] = useState('');
  const [weeklyTimer, setWeeklyTimer] = useState('');

  const quests = useGameStore(state => state.quests);
  const initializeQuests = useGameStore(state => state.initializeQuests);
  const claimQuestReward = useGameStore(state => state.claimQuestReward);

  // Initialize quests on mount
  useEffect(() => {
    initializeQuests();
  }, []);

  // Update timers
  useEffect(() => {
    const updateTimers = () => {
      setDailyTimer(formatTimeRemaining(getTimeUntilDailyReset()));
      setWeeklyTimer(formatTimeRemaining(getTimeUntilWeeklyReset()));
    };

    updateTimers();
    const interval = setInterval(updateTimers, 60000); // Update every minute
    return () => clearInterval(interval);
  }, []);

  const handleClaim = (questId: string, questType: 'daily' | 'weekly') => {
    claimQuestReward(questId, questType);
  };

  const renderQuest = (quest: ActiveQuest, questType: 'daily' | 'weekly') => {
    const def = getQuestDefinition(quest.definitionId);
    if (!def) return null;

    const progressPercent = Math.min(100, (quest.progress / def.objective.target) * 100);
    const rewardIcon = def.reward.type === 'wisps' ? '\u2601\uFE0F' :
                       def.reward.type === 'essence' ? '\u2728' : '\uD83D\uDCDA';

    return (
      <View
        key={quest.definitionId}
        style={[
          styles.questItem,
          quest.claimed && styles.questClaimed,
        ]}
      >
        <View style={styles.questHeader}>
          <Text style={styles.questIcon}>{def.icon}</Text>
          <View style={styles.questInfo}>
            <Text style={[
              styles.questName,
              quest.claimed && styles.claimedText,
            ]}>
              {def.name}
            </Text>
            <Text style={styles.questDesc}>{def.description}</Text>
          </View>
          <View style={styles.rewardBadge}>
            <Text style={styles.rewardIcon}>{rewardIcon}</Text>
            <Text style={styles.rewardAmount}>{def.reward.amount}</Text>
          </View>
        </View>

        {/* Progress bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${progressPercent}%` },
                quest.completed && styles.progressComplete,
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {Math.floor(quest.progress)}/{def.objective.target}
          </Text>
        </View>

        {/* Claim button */}
        {quest.completed && !quest.claimed && (
          <TouchableOpacity
            style={styles.claimButton}
            onPress={() => handleClaim(quest.definitionId, questType)}
          >
            <Text style={styles.claimButtonText}>Claim Reward</Text>
          </TouchableOpacity>
        )}

        {quest.claimed && (
          <Text style={styles.completedLabel}>{'\u2713'} Completed</Text>
        )}
      </View>
    );
  };

  // Count completed quests for the header button
  const dailyCompleted = quests.dailyQuests.filter(q => q.claimed).length;
  const weeklyCompleted = quests.weeklyQuests.filter(q => q.claimed).length;
  const dailyTotal = quests.dailyQuests.length;
  const weeklyTotal = quests.weeklyQuests.length;

  // Check if any quest is ready to claim
  const hasClaimable = quests.dailyQuests.some(q => q.completed && !q.claimed) ||
                       quests.weeklyQuests.some(q => q.completed && !q.claimed);

  return (
    <>
      {/* Quest button in header */}
      <TouchableOpacity
        style={[styles.headerButton, hasClaimable && styles.headerButtonActive]}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.headerIcon}>{'\uD83D\uDCDC'}</Text>
        <Text style={[styles.headerCount, hasClaimable && styles.headerCountActive]}>
          {dailyCompleted + weeklyCompleted}/{dailyTotal + weeklyTotal}
        </Text>
        {hasClaimable && <View style={styles.notificationDot} />}
      </TouchableOpacity>

      {/* Quest modal */}
      <Modal visible={showModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{'\uD83D\uDCDC'} Quests</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Text style={styles.closeButton}>{'\u2715'}</Text>
              </TouchableOpacity>
            </View>

            {/* Tab selector */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tab, selectedTab === 'daily' && styles.tabActive]}
                onPress={() => setSelectedTab('daily')}
              >
                <Text style={[styles.tabText, selectedTab === 'daily' && styles.tabTextActive]}>
                  Daily
                </Text>
                <Text style={styles.tabTimer}>{dailyTimer}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, selectedTab === 'weekly' && styles.tabActive]}
                onPress={() => setSelectedTab('weekly')}
              >
                <Text style={[styles.tabText, selectedTab === 'weekly' && styles.tabTextActive]}>
                  Weekly
                </Text>
                <Text style={styles.tabTimer}>{weeklyTimer}</Text>
              </TouchableOpacity>
            </View>

            {/* Quest list */}
            <ScrollView style={styles.questList}>
              {selectedTab === 'daily' ? (
                quests.dailyQuests.length > 0 ? (
                  quests.dailyQuests.map(q => renderQuest(q, 'daily'))
                ) : (
                  <Text style={styles.emptyText}>Loading quests...</Text>
                )
              ) : (
                quests.weeklyQuests.length > 0 ? (
                  quests.weeklyQuests.map(q => renderQuest(q, 'weekly'))
                ) : (
                  <Text style={styles.emptyText}>Loading quests...</Text>
                )
              )}
            </ScrollView>

            <Text style={styles.tip}>
              Complete quests for bonus rewards!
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
    borderColor: '#FF9800',
    position: 'relative',
  },
  headerButtonActive: {
    backgroundColor: '#fff3e0',
  },
  headerIcon: {
    fontSize: 18,
    marginRight: spacing.xs,
  },
  headerCount: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#FF9800',
  },
  headerCountActive: {
    color: '#E65100',
  },
  notificationDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#f44336',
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
    maxWidth: 450,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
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
  tabContainer: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cloudSoft,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tabActive: {
    backgroundColor: '#fff3e0',
    borderColor: '#FF9800',
  },
  tabText: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#FF9800',
  },
  tabTimer: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  questList: {
    maxHeight: 350,
  },
  questItem: {
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  questClaimed: {
    backgroundColor: '#e8f5e9',
    borderColor: '#4CAF50',
    opacity: 0.7,
  },
  questHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  questIcon: {
    fontSize: 28,
    marginRight: spacing.md,
  },
  questInfo: {
    flex: 1,
  },
  questName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  claimedText: {
    color: '#4CAF50',
  },
  questDesc: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  rewardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  rewardIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  rewardAmount: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#FF9800',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FF9800',
    borderRadius: 4,
  },
  progressComplete: {
    backgroundColor: '#4CAF50',
  },
  progressText: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    minWidth: 50,
    textAlign: 'right',
  },
  claimButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  claimButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: fontSizes.sm,
  },
  completedLabel: {
    color: '#4CAF50',
    fontWeight: '600',
    fontSize: fontSizes.sm,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textSecondary,
    padding: spacing.xl,
  },
  tip: {
    textAlign: 'center',
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

export default QuestPanel;
