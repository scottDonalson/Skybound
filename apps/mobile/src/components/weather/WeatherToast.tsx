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
import { WeatherType, GameEvent } from '../../types';
import { WEATHER_DEFINITIONS, getWeatherEffectText } from '../../config/weather';

const TOAST_DURATION = 3000; // 3 seconds

// Weather-specific colors
const WEATHER_COLORS: Record<string, string> = {
  sunny: '#FFD700',
  rainy: '#4A90D9',
  windy: '#87CEEB',
  cloudy: '#9E9E9E',
  stormy: '#6B5B95',
};

export const WeatherToast: React.FC = () => {
  const [currentWeatherToast, setCurrentWeatherToast] = useState<WeatherType | null>(null);
  const [currentEventToast, setCurrentEventToast] = useState<GameEvent | null>(null);
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  const weatherChangeNotification = useGameStore(state => state.weatherChangeNotification);
  const eventNotification = useGameStore(state => state.eventNotification);
  const clearWeatherNotification = useGameStore(state => state.clearWeatherNotification);
  const clearEventNotification = useGameStore(state => state.clearEventNotification);

  // Handle weather change notifications
  useEffect(() => {
    if (weatherChangeNotification && !currentWeatherToast && !currentEventToast) {
      showWeatherToast(weatherChangeNotification);
    }
  }, [weatherChangeNotification, currentWeatherToast, currentEventToast]);

  // Handle event notifications
  useEffect(() => {
    if (eventNotification && !currentWeatherToast && !currentEventToast) {
      showEventToast(eventNotification);
    }
  }, [eventNotification, currentWeatherToast, currentEventToast]);

  const showWeatherToast = (weather: WeatherType) => {
    setCurrentWeatherToast(weather);
    clearWeatherNotification();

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
      dismissToast();
    }, TOAST_DURATION);
  };

  const showEventToast = (event: GameEvent) => {
    setCurrentEventToast(event);
    clearEventNotification();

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
      dismissToast();
    }, TOAST_DURATION);
  };

  const dismissToast = () => {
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
      setCurrentWeatherToast(null);
      setCurrentEventToast(null);
    });
  };

  // Render weather change toast
  if (currentWeatherToast) {
    const weatherDef = WEATHER_DEFINITIONS[currentWeatherToast];
    const weatherColor = WEATHER_COLORS[currentWeatherToast] || colors.textSecondary;
    const effectText = getWeatherEffectText(currentWeatherToast);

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
          style={[styles.toast, { borderColor: weatherColor }]}
          onPress={dismissToast}
          activeOpacity={0.9}
        >
          <Text style={styles.icon}>{weatherDef.icon}</Text>
          <View style={styles.content}>
            <Text style={styles.label}>Weather Change</Text>
            <Text style={[styles.name, { color: weatherColor }]}>{weatherDef.name}</Text>
            <Text style={styles.effect}>{effectText}</Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  // Render event toast
  if (currentEventToast) {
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
          style={[styles.toast, styles.eventToast]}
          onPress={dismissToast}
          activeOpacity={0.9}
        >
          <Text style={styles.icon}>{currentEventToast.icon}</Text>
          <View style={styles.content}>
            <Text style={[styles.label, { color: '#FFD700' }]}>Special Event!</Text>
            <Text style={[styles.name, { color: '#FFD700' }]}>{currentEventToast.name}</Text>
            <Text style={styles.effect}>{currentEventToast.description}</Text>
          </View>
          <Text style={styles.sparkle}>{'✨'}</Text>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60, // Below header
    left: 0,
    right: 0,
    zIndex: 999,
    alignItems: 'center',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    maxWidth: 350,
  },
  eventToast: {
    borderColor: '#FFD700',
    backgroundColor: '#2a1a4a',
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
    color: '#87CEEB',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  name: {
    fontSize: fontSizes.md,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  effect: {
    fontSize: fontSizes.sm,
    color: '#aaaaaa',
    marginTop: 2,
  },
  sparkle: {
    fontSize: 24,
    marginLeft: spacing.md,
  },
});

export default WeatherToast;
