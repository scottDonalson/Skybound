import { Audio } from 'expo-av';
import { Platform } from 'react-native';

// Simple achievement unlock sound using Web Audio API for web
// and expo-av for native platforms

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (Platform.OS === 'web') {
    if (!audioContext) {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContext;
  }
  return null;
}

// Play a pleasant "achievement unlocked" chime
export async function playAchievementSound(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      const ctx = getAudioContext();
      if (!ctx) return;

      // Resume audio context if suspended (browser autoplay policy)
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const now = ctx.currentTime;

      // Create a pleasant two-note chime
      const notes = [523.25, 783.99]; // C5 and G5

      notes.forEach((freq, i) => {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(freq, now);

        gainNode.gain.setValueAtTime(0, now + i * 0.1);
        gainNode.gain.linearRampToValueAtTime(0.3, now + i * 0.1 + 0.05);
        gainNode.gain.linearRampToValueAtTime(0, now + i * 0.1 + 0.3);

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.start(now + i * 0.1);
        oscillator.stop(now + i * 0.1 + 0.4);
      });
    } else {
      // Native platforms - use expo-av
      const { sound } = await Audio.Sound.createAsync(
        // Use a built-in system sound or a bundled asset
        // For now, we'll generate a simple tone
        { uri: '' }, // Placeholder - would need actual sound file
        { shouldPlay: false }
      );
      // Since we don't have a sound file bundled, skip on native for now
      // In production, you'd bundle an actual sound file
    }
  } catch (error) {
    // Silently fail - sound is not critical
    console.log('Sound playback failed:', error);
  }
}
