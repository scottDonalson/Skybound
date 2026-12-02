/**
 * Web stand-in. The reworked game is phone-first and its map is drawn with
 * Skia, which this project does not load on the web. The browser keeps showing
 * the earlier prototype until that changes.
 */

export { IslandScreen as GameScreen } from '../screens';
export { IslandScreen as default } from '../screens';
