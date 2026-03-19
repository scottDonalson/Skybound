import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
} from 'react-native';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { ACHIEVEMENTS, AchievementId } from '../../types';
import { playAchievementSound } from '../../utils/sounds';

const TOAST_DURATION = 3000; // 3 seconds

export const AchievementToast: React.FC = () => {
  const [currentToast, setCurrentToast] = useState<AchievementId | null>(null);
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  const getUnnotifiedAchievements = useGameStore(state => state.getUnnotifiedAchievements);
  const markAchievementNotified = useGameStore(state => state.markAchievementNotified);

  // Check for unnotified achievements
  useEffect(() => {
    const checkToasts = () => {
      if (currentToast) return; // Already showing a toast

      const unnotified = getUnnotifiedAchievements();
      if (unnotified.length > 0) {
        showToast(unnotified[0]);
      }
    };

    // Check immediately and then every second
    checkToasts();
    const interval = setInterval(checkToasts, 1000);
    return () => clearInterval(interval);
  }, [currentToast, getUnnotifiedAchievements]);

  const showToast = (id: AchievementId) => {
    setCurrentToast(id);

    // Play achievement sound
    playAchievementSound();

    // Animate in
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto dismiss after duration
    setTimeout(() => {
      dismissToast(id);
    }, TOAST_DURATION);
  };

  const dismissToast = (id: AchievementId) => {
    // Mark as notified
    markAchievementNotified(id);

    // Animate out
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setCurrentToast(null);
    });
  };

  if (!currentToast) return null;

  const achievement = ACHIEVEMENTS[currentToast];
  const rewardText = achievement.reward
    ? achievement.reward.type === 'wisps'
      ? `+${achievement.reward.amount} Wisps`
      : `+${achievement.reward.amount} Essence`
    : null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      <TouchableOpacity
        style={styles.toast}
        onPress={() => dismissToast(currentToast)}
        activeOpacity={0.9}
      >
        <Text style={styles.icon}>{achievement.icon}</Text>
        <View style={styles.content}>
          <Text style={styles.label}>Achievement Unlocked!</Text>
          <Text style={styles.name}>{achievement.name}</Text>
          {rewardText && <Text style={styles.reward}>{rewardText}</Text>}
        </View>
        <Text style={styles.trophy}>🏆</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    alignItems: 'center',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.xl,
    borderWidth: 2,
    borderColor: '#FFD700',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    maxWidth: 350,
  },
  icon: {
    fontSize: 32,
    marginRight: spacing.md,
  },
  content: {
    flex: 1,
  },
  label: {
    fontSize: fontSizes.xs,
    color: '#FFD700',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  name: {
    fontSize: fontSizes.md,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  reward: {
    fontSize: fontSizes.sm,
    color: colors.success,
    marginTop: 2,
  },
  trophy: {
    fontSize: 24,
    marginLeft: spacing.md,
  },
});

export default AchievementToast;
