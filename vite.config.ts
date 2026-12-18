import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Writes dist/sw.js from sw-template.js with the list of every built file and a
// version hash of their contents, so each deploy ships a fresh offline cache.
const pwaServiceWorker = (): Plugin => {
  let outDir = 'dist';
  return {
    name: 'pwa-sw',
    apply: 'build',
    enforce: 'post',
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      const skip = new Set(['sw.js', 'robots.txt', 'sitemap.xml']);
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of fs.readdirSync(dir).sort()) {
          const full = path.join(dir, name);
          if (fs.statSync(full).isDirectory()) walk(full);
          else {
            const rel = path.relative(outDir, full).split(path.sep).join('/');
            if (!skip.has(rel) && !/^google.*\.html$/.test(rel)) files.push(rel);
          }
        }
      };
      walk(outDir);
      const hash = crypto.createHash('sha256');
      files.forEach(f => { hash.update(f); hash.update(fs.readFileSync(path.join(outDir, f))); });
      const version = hash.digest('hex').slice(0, 12);
      const precache = ['./', ...files.filter(f => f !== 'index.html')];
      const sw = fs.readFileSync(path.resolve(__dirname, 'sw-template.js'), 'utf8')
        .replace("'__VERSION__'", `'${version}'`)
        .replace('= __PRECACHE__;', `= ${JSON.stringify(precache)};`);
      fs.writeFileSync(path.join(outDir, 'sw.js'), sw);
    },
  };
};

export default defineConfig({
  base: '/Earlessly/',
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: [
      'localhost',
      '127.0.0.1',
      '.ngrok-free.app',
      'yuehsheng.github.io'
    ]
  },
  plugins: [react(), pwaServiceWorker()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  }
});
