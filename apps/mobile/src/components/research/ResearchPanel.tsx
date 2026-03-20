import React, { useState } from 'react';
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
import { ResearchId, ResearchCategory } from '../../types';
import {
  RESEARCH_DEFINITIONS,
  CATEGORY_INFO,
  getResearchByCategory,
  canUnlockResearch,
  getTotalResearchCount,
} from '../../config/research';

export const ResearchPanel: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ResearchCategory>('production');

  const research = useGameStore(state => state.research);
  const unlockResearch = useGameStore(state => state.unlockResearch);
  const canAffordResearch = useGameStore(state => state.canAffordResearch);

  const completedCount = research.completed.length;
  const totalCount = getTotalResearchCount();

  const handleUnlock = (researchId: ResearchId) => {
    unlockResearch(researchId);
  };

  const renderResearchItem = (researchId: ResearchId) => {
    const def = RESEARCH_DEFINITIONS[researchId];
    const isCompleted = research.completed.includes(researchId);
    const isAvailable = canUnlockResearch(researchId, research.completed);
    const canAfford = canAffordResearch(researchId);

    return (
      <TouchableOpacity
        key={researchId}
        style={[
          styles.researchItem,
          isCompleted && styles.researchCompleted,
          !isAvailable && !isCompleted && styles.researchLocked,
        ]}
        onPress={() => isAvailable && canAfford && handleUnlock(researchId)}
        disabled={isCompleted || !isAvailable || !canAfford}
      >
        <Text style={styles.researchIcon}>{def.icon}</Text>
        <View style={styles.researchInfo}>
          <Text style={[
            styles.researchName,
            isCompleted && styles.completedText,
          ]}>
            {def.name}
            {isCompleted && ' \u2713'}
          </Text>
          <Text style={styles.researchDesc}>{def.description}</Text>
          {!isCompleted && (
            <Text style={[
              styles.researchCost,
              canAfford ? styles.canAfford : styles.cantAfford,
            ]}>
              {'\uD83D\uDCDA'} {def.cost} Knowledge
            </Text>
          )}
          {!isCompleted && !isAvailable && def.prerequisites.length > 0 && (
            <Text style={styles.prereqText}>
              Requires: {def.prerequisites.map(p => RESEARCH_DEFINITIONS[p].name).join(', ')}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const categories: ResearchCategory[] = ['production', 'efficiency', 'expansion', 'weather'];

  return (
    <>
      {/* Research button in header */}
      <TouchableOpacity
        style={styles.headerButton}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.headerIcon}>{'\uD83D\uDD2C'}</Text>
        <Text style={styles.headerCount}>{completedCount}/{totalCount}</Text>
      </TouchableOpacity>

      {/* Research modal */}
      <Modal visible={showModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{'\uD83D\uDD2C'} Research</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Text style={styles.closeButton}>{'\u2715'}</Text>
              </TouchableOpacity>
            </View>

            {/* Knowledge display */}
            <View style={styles.knowledgeBar}>
              <Text style={styles.knowledgeIcon}>{'\uD83D\uDCDA'}</Text>
              <Text style={styles.knowledgeText}>
                {Math.floor(research.knowledgePoints)} Knowledge
              </Text>
            </View>

            {/* Category tabs */}
            <View style={styles.categoryTabs}>
              {categories.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryTab,
                    selectedCategory === cat && styles.categoryTabActive,
                    { borderColor: CATEGORY_INFO[cat].color },
                  ]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text style={styles.categoryIcon}>{CATEGORY_INFO[cat].icon}</Text>
                  <Text style={[
                    styles.categoryName,
                    selectedCategory === cat && { color: CATEGORY_INFO[cat].color },
                  ]}>
                    {CATEGORY_INFO[cat].name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Research list */}
            <ScrollView style={styles.researchList}>
              {getResearchByCategory(selectedCategory).map(r => renderResearchItem(r.id))}
            </ScrollView>

            <Text style={styles.tip}>
              Build Observatories to generate Knowledge points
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
  headerIcon: {
    fontSize: 18,
    marginRight: spacing.xs,
  },
  headerCount: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#9C27B0',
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
  knowledgeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a1a4a',
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  knowledgeIcon: {
    fontSize: 20,
    marginRight: spacing.sm,
  },
  knowledgeText: {
    fontSize: fontSizes.lg,
    fontWeight: 'bold',
    color: '#9C27B0',
  },
  categoryTabs: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  categoryTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.cloudSoft,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  categoryTabActive: {
    backgroundColor: '#f0e6ff',
  },
  categoryIcon: {
    fontSize: 16,
  },
  categoryName: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  researchList: {
    maxHeight: 350,
  },
  researchItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  researchCompleted: {
    backgroundColor: '#e8f5e9',
    borderColor: '#4CAF50',
  },
  researchLocked: {
    opacity: 0.5,
  },
  researchIcon: {
    fontSize: 28,
    marginRight: spacing.md,
  },
  researchInfo: {
    flex: 1,
  },
  researchName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  completedText: {
    color: '#4CAF50',
  },
  researchDesc: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  researchCost: {
    fontSize: fontSizes.sm,
    marginTop: spacing.xs,
    fontWeight: '600',
  },
  canAfford: {
    color: '#4CAF50',
  },
  cantAfford: {
    color: '#f44336',
  },
  prereqText: {
    fontSize: fontSizes.xs,
    color: '#FF9800',
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  tip: {
    textAlign: 'center',
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

export default ResearchPanel;
