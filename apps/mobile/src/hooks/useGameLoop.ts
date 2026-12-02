import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useGameStore } from '../stores';
import { TICK_INTERVAL_MS } from '../config/constants';
import { useStoreHydrated } from './useStoreHydrated';

export const useGameLoop = () => {
  const processTick = useGameStore(state => state.processTick);
  const processOfflineProgress = useGameStore(state => state.processOfflineProgress);
  const initializeGame = useGameStore(state => state.initializeGame);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appState = useRef(AppState.currentState);
  const hydrated = useStoreHydrated();

  useEffect(() => {
    // Wait for the saved game to load before touching it
    if (!hydrated) return;

    // Initialize game once the save is loaded
    initializeGame();

    // Start game loop
    intervalRef.current = setInterval(() => {
      processTick();
    }, TICK_INTERVAL_MS);

    // Handle app state changes (background/foreground)
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (appState.current?.match(/inactive|background/) && nextAppState === 'active') {
        // App came to foreground - process offline progress
        processOfflineProgress();
      }
      appState.current = nextAppState;
    });

    // Cleanup
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      subscription.remove();
    };
  }, [hydrated, processTick, processOfflineProgress, initializeGame]);
};
