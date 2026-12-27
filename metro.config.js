const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Міграції Drizzle імпортуються як .sql.
config.resolver.sourceExts.push('sql');
// expo-sqlite у вебі (лише для перегляду в браузері під час розробки) працює через wasm.
config.resolver.assetExts.push('wasm');
// react-native-svg тягне розбір CSS для <SvgCss>; у застосунку його немає, тож ці бібліотеки не потрібні.
const UNUSED_SVG_CSS = ['css-tree', 'css-select'];
const { resolveRequest } = config.resolver;
config.resolver.resolveRequest = (context, name, platform) =>
  UNUSED_SVG_CSS.includes(name) && /[\\/]react-native-svg[\\/]/.test(context.originModulePath)
    ? { type: 'empty' }
    : (resolveRequest ?? context.resolveRequest)(context, name, platform);
const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhanced = enhanceMiddleware ? enhanceMiddleware(middleware, metroServer) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return enhanced(req, res, next);
  };
};

module.exports = config;
