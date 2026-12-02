import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface State {
  error: Error | null;
}

/**
 * Catches anything that goes wrong while drawing the game, so a fault shows a
 * way back in and not a blank screen. The saved game is written separately and
 * is not touched by a crash here.
 */
export class CrashScreen extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <View style={styles.root}>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.body}>
          The game hit a fault and stopped drawing. Your islands are saved and were not affected.
        </Text>
        <TouchableOpacity style={styles.button} onPress={() => this.setState({ error: null })}>
          <Text style={styles.buttonText}>Try again</Text>
        </TouchableOpacity>
        <ScrollView style={styles.detail}>
          <Text style={styles.detailText}>{String(error.message || error)}</Text>
        </ScrollView>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#152232', padding: 28, paddingTop: 90 },
  title: { color: '#FFFFFF', fontSize: 24, fontWeight: '700', marginBottom: 10 },
  body: { color: '#E6EEF5', fontSize: 15, lineHeight: 21 },
  button: { backgroundColor: '#3A86FF', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 22 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  detail: { marginTop: 22, maxHeight: 160 },
  detailText: { color: '#7C8EA1', fontSize: 12 },
});
