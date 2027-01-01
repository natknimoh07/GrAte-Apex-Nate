// Builds the page into dist/: public/ as it is, and src/app.jsx with everything it needs in one file.
// `@/…` is a file of GrAte Apex (ga/), or its stand-in when it belongs to a learner's account (stand-ins/).
import { existsSync } from 'node:fs';
import { cp, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const root = import.meta.dirname;
const ENDINGS = ['.web.tsx', '.web.ts', '.tsx', '.ts', '.jsx', '.js', ''];
const PACKAGES = { 'react-native': './stand-ins/packages/react-native.js', 'react-native-reanimated': './stand-ins/packages/reanimated.js', 'react-native-safe-area-context': './stand-ins/packages/safe-area.js', 'expo-router': './stand-ins/packages/expo-router.js', '@react-native/assets-registry/registry': 'react-native-web/dist/modules/AssetRegistry' };

export const grateApex = {
  name: 'grate-apex',
  setup(tool) {
    tool.onResolve({ filter: /^@\// }, ({ path }) => {
      if (path.endsWith('.css')) return { path, namespace: 'nothing' }; // public/styles.css has Nate's own
      const name = path.slice(2);
      for (const place of ['stand-ins', 'ga']) for (const ending of ENDINGS) { const file = join(root, place, name + ending); if (existsSync(file)) return { path: file }; }
      return { errors: [{ text: `${path} is in neither ga/ nor stand-ins/.` }] };
    });
    tool.onLoad({ filter: /.*/, namespace: 'nothing' }, () => ({ contents: '' }));
    const ours = new RegExp(`^(${Object.keys(PACKAGES).join('|')})$`);
    tool.onResolve({ filter: ours }, ({ path }) => (PACKAGES[path].startsWith('.') ? { path: resolve(root, PACKAGES[path]) } : tool.resolve(PACKAGES[path], { resolveDir: root, kind: 'import-statement' })));
  },
};
export const options = {
  bundle: true, format: 'esm', target: 'es2020', jsx: 'automatic', absWorkingDir: root,
  resolveExtensions: ['.web.js', '.web.jsx', '.web.ts', '.web.tsx', '.mjs', '.js', '.jsx', '.ts', '.tsx', '.json'], mainFields: ['browser', 'module', 'main'],
  loader: { '.png': 'file' }, assetNames: 'pictures/[name]-[hash]', publicPath: '/',
  define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false', global: 'globalThis' }, plugins: [grateApex], logLevel: 'info',
};

if (process.argv[1] === join(root, 'build.mjs')) {
  await rm('dist', { recursive: true, force: true });
  await cp('public', 'dist', { recursive: true });
  await build({ ...options, entryPoints: ['src/app.jsx'], minify: true, outfile: 'dist/app.js' });
}
