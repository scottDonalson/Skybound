import { useEffect, useState } from 'react';
import { useGameStore } from '../stores';

/**
 * True once the saved game has been loaded from storage.
 *
 * Storage is asynchronous on phones, so the store starts with default values.
 * Nothing should initialise the game or run a tick until this is true:
 * otherwise a returning player is treated as new and their offline progress
 * is skipped.
 */
export const useStoreHydrated = (): boolean => {
  const [hydrated, setHydrated] = useState(() => useGameStore.persist.hasHydrated());

  useEffect(() => {
    if (useGameStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    return useGameStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  return hydrated;
};
