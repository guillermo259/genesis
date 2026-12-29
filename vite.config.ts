import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function offlineGame(): Plugin {
  return {
    name: 'genesis-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const assets: string[] = [];
      const landscapes: Record<string, string> = {};
      const textures: string[] = [];
      for (const file of Object.values(bundle)) {
        if (!file.fileName.startsWith('assets/')) continue;
        assets.push(file.fileName);
        if (file.type !== 'asset') continue;
        const name = file.names[0];
        if (/^base(-[a-z]+)?\.webp$/.test(name)) landscapes[file.fileName] = 'offline/' + name;
        if (name === 'mars.webp' || name === 'clouds.webp') textures.push(file.fileName);
      }
      // Changes to unversioned files must also trigger a worker update.
      const revision = createHash('sha256').update(readFileSync('index.html'));
      for (const path of ['genesis.svg', 'manifest.webmanifest', ...Object.values(landscapes)])
        revision.update(readFileSync('public/' + path));
      const source = [
        '// ' + revision.digest('hex').slice(0, 16),
        'const ASSETS = ' + JSON.stringify(assets.sort()) + ';',
        'const LANDSCAPES = ' + JSON.stringify(landscapes) + ';',
        'const TEXTURES = ' + JSON.stringify(textures) + ';',
        readFileSync('src/sw.js', 'utf8'),
      ].join('\n');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [react(), offlineGame()],
  server: {
    allowedHosts: ['.run.app'],
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
