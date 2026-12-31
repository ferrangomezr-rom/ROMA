// Solo para la vista web de revisión: expo-sqlite en web necesita cargar su .wasm.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');

module.exports = config;
