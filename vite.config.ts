import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const STATIC_ROOT_FILES = [
  'style.css',
  'foods.js',
  'sheets-sync.js',
  'app.js',
  'firebase-applet-config.json',
  'manifest.webmanifest',
  'sw.js',
  'icon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-generator.html',
  'README.md',
];

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      {
        name: 'copy-static-my-meals-files',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;
          for (const file of STATIC_ROOT_FILES) {
            const src = path.resolve(__dirname, file);
            const dest = path.resolve(distDir, file);
            if (fs.existsSync(src)) {
              fs.copyFileSync(src, dest);
            }
          }
        },
      },
    ],
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
