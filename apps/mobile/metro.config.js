const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Force Metro to prioritize require and react-native exports over modern ESM imports
// This fixes the "Cannot use 'import.meta' outside a module" error with Zustand v5
config.resolver.unstable_conditionNames = [
  'browser',
  'require',
  'react-native',
];

// Ensure proper handling for web
config.resolver.sourceExts = [...config.resolver.sourceExts, 'mjs', 'cjs'];

// Web specific transformer options
config.transformer = {
  ...config.transformer,
  minifierConfig: {
    keep_classnames: true,
    keep_fnames: true,
    mangle: {
      keep_classnames: true,
      keep_fnames: true,
    },
  },
};

module.exports = config;
