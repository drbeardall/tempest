const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');
const config = getDefaultConfig(projectRoot);
config.watchFolders = [workspaceRoot];
// Expo 57 scopes its on-demand filesystem to the server root during exports.
// Both native entry and the deliberately shared core/config are inside this root.
config.server.unstable_serverRoot = workspaceRoot;
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules'), path.resolve(workspaceRoot, 'node_modules')];
// Expo's entry request remains relative to the native app when serverRoot is shared.
// Resolve that one entry explicitly; all other imports use the normal resolver.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const requested = moduleName === './node_modules/expo/AppEntry'
    ? path.join(projectRoot, 'node_modules/expo/AppEntry.js')
    : moduleName;
  return context.resolveRequest(context, requested, platform);
};
// Shared pure TypeScript must use this app's React/native dependencies.
config.resolver.extraNodeModules = {
  react: path.resolve(projectRoot, 'node_modules/react'),
  'react-native': path.resolve(projectRoot, 'node_modules/react-native'),
};
module.exports = config;
