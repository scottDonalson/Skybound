/**
 * Web stand-in for the map spike.
 *
 * The spike exists to measure rendering and touch on a phone, so the web build
 * does not load Skia at all.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export interface MapSpikeProps {
  onMerge?: (event: { type: string; level: number; x: number; y: number }) => void;
}

export const MapSpike: React.FC<MapSpikeProps> = () => (
  <View style={styles.root}>
    <Text style={styles.title}>Map spike</Text>
    <Text style={styles.body}>
      This spike runs on a phone only. Start it with "npm run spike" and open it on a device.
    </Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#BFE6F5' },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  body: { fontSize: 15, textAlign: 'center' },
});

export default MapSpike;
