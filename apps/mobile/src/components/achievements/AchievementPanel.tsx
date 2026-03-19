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
  ACHIEVEMENTS,
  AchievementId,
  AchievementCategory,
  CATEGORY_INFO,
  formatRelativeTime,
} from '../../types';

const CATEGORY_ORDER: AchievementCategory[] = [
  'resources',
  'buildings',
  'citizens',
  'islands',
  'prestige',
  'misc',
];

export const AchievementPanel: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<AchievementCategory | null>('resources');

  const achievements = useGameStore(state => state.achievements);
  const getUnlockedAchievements = useGameStore(state => state.getUnlockedAchievements);
  const getAchievementProgress = useGameStore(state => state.getAchievementProgress);

  const unlockedCount = getUnlockedAchievements().length;
  const totalCount = Object.keys(ACHIEVEMENTS).length;

  // Group achievements by category
  const achievementsByCategory = CATEGORY_ORDER.reduce((acc, category) => {
    acc[category] = (Object.keys(ACHIEVEMENTS) as AchievementId[]).filter(
      id => ACHIEVEMENTS[id].category === category
    );
    return acc;
  }, {} as Record<AchievementCategory, AchievementId[]>);

  const toggleCategory = (category: AchievementCategory) => {
    setExpandedCategory(expandedCategory === category ? null : category);
  };

  const getRewardText = (achievement: typeof ACHIEVEMENTS[AchievementId]): string => {
    if (!achievement.reward) return '';
    if (achievement.reward.type === 'wisps') {
      return `+${achievement.reward.amount} Wisps`;
    } else if (achievement.reward.type === 'essence') {
      return `+${achievement.reward.amount} Essence`;
    }
    return '';
  };

  return (
    <>
      {/* Achievement Button */}
      <TouchableOpacity
        style={styles.achievementButton}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.achievementButtonIcon}>🏆</Text>
        <Text style={styles.achievementButtonText}>
          {unlockedCount}/{totalCount}
        </Text>
      </TouchableOpacity>

      {/* Achievement Modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.header}>
              <Text style={styles.title}>🏆 Achievements</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Progress */}
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${(unlockedCount / totalCount) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {unlockedCount} / {totalCount} unlocked
              </Text>
            </View>

            {/* Category List */}
            <ScrollView style={styles.categoryList}>
              {CATEGORY_ORDER.map(category => {
                const categoryAchievements = achievementsByCategory[category];
                const categoryUnlocked = categoryAchievements.filter(
                  id => achievements[id]?.unlockedAt
                ).length;
                const isExpanded = expandedCategory === category;
                const categoryInfo = CATEGORY_INFO[category];

                return (
                  <View key={category} style={styles.categoryContainer}>
                    <TouchableOpacity
                      style={styles.categoryHeader}
                      onPress={() => toggleCategory(category)}
                    >
                      <Text style={styles.categoryIcon}>{categoryInfo.icon}</Text>
                      <Text style={styles.categoryName}>{categoryInfo.name}</Text>
                      <Text style={styles.categoryProgress}>
                        {categoryUnlocked}/{categoryAchievements.length}
                      </Text>
                      <Text style={styles.expandIcon}>
                        {isExpanded ? '▼' : '▶'}
                      </Text>
                    </TouchableOpacity>

                    {isExpanded && (
                      <View style={styles.achievementList}>
                        {categoryAchievements.map(id => {
                          const achievement = ACHIEVEMENTS[id];
                          const achievementState = achievements[id];
                          const isUnlocked = !!achievementState?.unlockedAt;
                          const progressData = !isUnlocked ? getAchievementProgress(id) : null;

                          return (
                            <View
                              key={id}
                              style={[
                                styles.achievementRow,
                                isUnlocked && styles.achievementRowUnlocked,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.achievementIcon,
                                  !isUnlocked && styles.achievementIconLocked,
                                ]}
                              >
                                {isUnlocked ? achievement.icon : '🔒'}
                              </Text>
                              <View style={styles.achievementInfo}>
                                <Text
                                  style={[
                                    styles.achievementName,
                                    !isUnlocked && styles.achievementNameLocked,
                                  ]}
                                >
                                  {achievement.name}
                                </Text>
                                <Text style={styles.achievementDesc}>
                                  {achievement.description}
                                </Text>
                                {/* Progress bar for locked achievements */}
                                {!isUnlocked && progressData && (
                                  <View style={styles.progressWrapper}>
                                    <View style={styles.achievementProgressBar}>
                                      <View
                                        style={[
                                          styles.achievementProgressFill,
                                          { width: `${(progressData.current / progressData.target) * 100}%` },
                                        ]}
                                      />
                                    </View>
                                    <Text style={styles.achievementProgressText}>
                                      {progressData.current.toLocaleString()} / {progressData.target.toLocaleString()}
                                    </Text>
                                  </View>
                                )}
                                {/* Timestamp for unlocked achievements */}
                                {isUnlocked && achievementState?.unlockedAt && (
                                  <Text style={styles.achievementTimestamp}>
                                    Unlocked {formatRelativeTime(achievementState.unlockedAt)}
                                  </Text>
                                )}
                                {achievement.reward && (
                                  <Text
                                    style={[
                                      styles.achievementReward,
                                      isUnlocked && styles.achievementRewardEarned,
                                    ]}
                                  >
                                    {isUnlocked ? '✓ ' : ''}{getRewardText(achievement)}
                                  </Text>
                                )}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  // Button
  achievementButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderColor: '#CD7F32', // Bronze color
    gap: spacing.xs,
  },
  achievementButtonIcon: {
    fontSize: 16,
  },
  achievementButtonText: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textPrimary,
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
  // Progress
  progressContainer: {
    marginBottom: spacing.lg,
  },
  progressBar: {
    height: 8,
    backgroundColor: colors.cloudSoft,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#CD7F32',
    borderRadius: 4,
  },
  progressText: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  // Categories
  categoryList: {
    maxHeight: 450,
  },
  categoryContainer: {
    marginBottom: spacing.sm,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cloudSoft,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  categoryIcon: {
    fontSize: 20,
    marginRight: spacing.sm,
  },
  categoryName: {
    flex: 1,
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  categoryProgress: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginRight: spacing.sm,
  },
  expandIcon: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  // Achievements
  achievementList: {
    paddingLeft: spacing.md,
    paddingTop: spacing.sm,
  },
  achievementRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.cloudSoft,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
    opacity: 0.6,
  },
  achievementRowUnlocked: {
    opacity: 1,
    backgroundColor: '#FFF8DC', // Cornsilk
  },
  achievementIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  achievementIconLocked: {
    opacity: 0.5,
  },
  achievementInfo: {
    flex: 1,
  },
  achievementName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  achievementNameLocked: {
    color: colors.textSecondary,
  },
  achievementDesc: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  achievementReward: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 4,
  },
  achievementRewardEarned: {
    color: colors.success,
    fontWeight: '600',
  },
  // Progress indicator
  progressWrapper: {
    marginTop: 6,
  },
  achievementProgressBar: {
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  achievementProgressFill: {
    height: '100%',
    backgroundColor: '#CD7F32',
    borderRadius: 3,
  },
  achievementProgressText: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  // Timestamp
  achievementTimestamp: {
    fontSize: 10,
    color: colors.success,
    marginTop: 4,
    fontStyle: 'italic',
  },
});

export default AchievementPanel;
