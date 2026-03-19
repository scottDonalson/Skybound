import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Building, BuildingType, Position } from '../../types';
import { colors, buildingColors, levelColors } from '../../theme/colors';
import { fontSizes, borderRadius } from '../../theme/typography';
import { CELL_SIZE, CELL_GAP } from '../../config/constants';

interface DraggableBuildingProps {
  building: Building;
  onPress?: () => void;
  onLongPress?: () => void;
  onDragStart?: () => void;
  onDragEnd?: (targetPosition: Position | null) => void;
  onHover?: (position: Position | null) => void;
  gridOffset: { x: number; y: number };
}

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

export const DraggableBuilding: React.FC<DraggableBuildingProps> = ({
  building,
  onPress,
  onLongPress,
  onDragStart,
  onDragEnd,
  onHover,
  gridOffset,
}) => {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const zIndex = useSharedValue(1);
  const [isDragging, setIsDragging] = useState(false);

  const cellWithGap = CELL_SIZE + CELL_GAP;

  const getGridPosition = (absX: number, absY: number): Position | null => {
    const gridX = Math.round((absX - gridOffset.x) / cellWithGap);
    const gridY = Math.round((absY - gridOffset.y) / cellWithGap);

    if (gridX >= 0 && gridX < 7 && gridY >= 0 && gridY < 7) {
      return { x: gridX, y: gridY };
    }
    return null;
  };

  const triggerHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const startDrag = () => {
    setIsDragging(true);
    onDragStart?.();
  };

  const endDrag = (pos: Position | null) => {
    setIsDragging(false);
    onDragEnd?.(pos);
  };

  const panGesture = Gesture.Pan()
    .minDistance(10)
    .onStart(() => {
      zIndex.value = 100;
      scale.value = withSpring(1.15);
      runOnJS(triggerHaptic)();
      runOnJS(startDrag)();
    })
    .onUpdate((event) => {
      translateX.value = event.translationX;
      translateY.value = event.translationY;

      // Calculate hover position for merge feedback
      const currentX = building.position.x * cellWithGap + gridOffset.x + event.translationX;
      const currentY = building.position.y * cellWithGap + gridOffset.y + event.translationY;
      const hoverPos = getGridPosition(currentX + CELL_SIZE / 2, currentY + CELL_SIZE / 2);

      runOnJS(onHover || (() => {}))(hoverPos);
    })
    .onEnd((event) => {
      const finalX = building.position.x * cellWithGap + gridOffset.x + event.translationX;
      const finalY = building.position.y * cellWithGap + gridOffset.y + event.translationY;
      const targetPos = getGridPosition(finalX + CELL_SIZE / 2, finalY + CELL_SIZE / 2);

      // Animate back to original position
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      scale.value = withSpring(1);
      zIndex.value = 1;

      runOnJS(endDrag)(targetPos);
      runOnJS(onHover || (() => {}))(null);
    });

  const tapGesture = Gesture.Tap()
    .onEnd(() => {
      runOnJS(onPress || (() => {}))();
    });

  const longPressGesture = Gesture.LongPress()
    .minDuration(500)
    .onStart(() => {
      runOnJS(triggerHaptic)();
      runOnJS(onLongPress || (() => {}))();
    });

  const composedGesture = Gesture.Exclusive(panGesture, longPressGesture, tapGesture);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    zIndex: zIndex.value,
  }));

  const bgColor = buildingColors[building.type] || buildingColors.empty;
  const levelColor = levelColors[building.level] || levelColors[1];
  const icon = getBuildingIcon(building.type);

  return (
    <GestureDetector gesture={composedGesture}>
      <Animated.View
        style={[
          styles.tile,
          { backgroundColor: bgColor },
          building.level > 1 && { borderColor: levelColor, borderWidth: 2 },
          isDragging && styles.dragging,
          animatedStyle,
        ]}
      >
        <Text style={styles.icon}>{icon}</Text>
        {building.level > 1 && (
          <View style={[styles.levelBadge, { backgroundColor: levelColor }]}>
            <Text style={styles.levelText}>{building.level}</Text>
          </View>
        )}
        {building.isProducing && (
          <View style={styles.producingIndicator} />
        )}
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  tile: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  icon: {
    fontSize: 24,
  },
  levelBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: borderRadius.round,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelText: {
    fontSize: fontSizes.xs,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  producingIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 6,
    height: 6,
    borderRadius: borderRadius.round,
    backgroundColor: colors.success,
  },
  dragging: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});

export default DraggableBuilding;
