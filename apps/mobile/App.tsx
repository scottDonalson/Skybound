import React from 'react';
import { CrashScreen } from './src/game/CrashScreen';
import { GameScreen } from './src/game/GameScreen';
import { watchForProblems } from './src/game/problemReport';

watchForProblems();

// On a phone this is the reworked game (roadmap M1). In a browser,
// GameScreen.web.tsx shows the earlier prototype.
export default function App() {
  return (
    <CrashScreen>
      <GameScreen />
    </CrashScreen>
  );
}
