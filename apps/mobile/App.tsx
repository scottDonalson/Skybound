import React from 'react';
import { View } from 'react-native';
import { IslandScreen } from './src/screens';

// Development spikes, selected with an environment variable so the normal app
// never loads their native modules. `npm run spike` sets EXPO_PUBLIC_SPIKE=map.
const SPIKE = process.env.EXPO_PUBLIC_SPIKE;

export default function App() {
  if (SPIKE === 'map') {
    const { MapSpike } = require('./src/spike/MapSpike');
    return <MapSpike onMerge={(event: unknown) => console.log('[spike] merge', event)} />;
  }

  return (
    <View style={{ flex: 1 }}>
      <IslandScreen />
    </View>
  );
}
