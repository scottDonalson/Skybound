import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import {
  WEATHER_DEFINITIONS,
  getWeatherEffectText,
  formatTimeRemaining,
} from '../../config/weather';

// Weather-specific colors
const WEATHER_COLORS: Record<string, string> = {
  sunny: '#FFD700',    // Gold
  rainy: '#4A90D9',    // Blue
  windy: '#87CEEB',    // Sky blue
  cloudy: '#9E9E9E',   // Gray
  stormy: '#6B5B95',   // Purple
};

export const WeatherPanel: React.FC = () => {
  const weather = useGameStore(state => state.weather);
  const activeEvent = useGameStore(state => state.activeEvent);
  const [timeRemaining, setTimeRemaining] = useState('');

  // Update time remaining every second
  useEffect(() => {
    const updateTime = () => {
      const now = Date.now();
      const remaining = weather.endTime - now;
      setTimeRemaining(formatTimeRemaining(remaining));
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [weather.endTime]);

  const weatherDef = WEATHER_DEFINITIONS[weather.current];
  const effectText = getWeatherEffectText(weather.current);
  const weatherColor = WEATHER_COLORS[weather.current] || colors.textSecondary;

  return (
    <View style={styles.container}>
      {/* Weather bar */}
      <View style={[styles.weatherBar, { borderColor: weatherColor }]}>
        <Text style={styles.weatherIcon}>{weatherDef.icon}</Text>
        <View style={styles.weatherInfo}>
          <Text style={[styles.weatherName, { color: weatherColor }]}>
            {weatherDef.name}
          </Text>
          <Text style={styles.weatherEffect}>
            {effectText}
          </Text>
        </View>
        <View style={styles.timerContainer}>
          <Text style={styles.timerIcon}>{'⏱️'}</Text>
          <Text style={styles.timerText}>{timeRemaining}</Text>
        </View>
      </View>

      {/* Active event overlay */}
      {activeEvent && (
        <View style={styles.eventBar}>
          <Text style={styles.eventIcon}>{activeEvent.icon}</Text>
          <Text style={styles.eventName}>{activeEvent.name}!</Text>
          <Text style={styles.eventDesc}>{activeEvent.description}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: spacing.sm,
  },
  weatherBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
  },
  weatherIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  weatherInfo: {
    flex: 1,
  },
  weatherName: {
    fontSize: fontSizes.md,
    fontWeight: '600',
  },
  weatherEffect: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timerIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  timerText: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    fontFamily: 'monospace',
  },
  // Event bar
  eventBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a1a4a',
    borderRadius: borderRadius.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  eventIcon: {
    fontSize: 20,
    marginRight: spacing.sm,
  },
  eventName: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#FFD700',
    marginRight: spacing.sm,
  },
  eventDesc: {
    fontSize: fontSizes.xs,
    color: '#ffffff',
    flex: 1,
  },
});

export default WeatherPanel;
