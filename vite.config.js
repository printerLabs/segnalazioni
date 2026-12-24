import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { readFileSync } from 'node:fs';

// Una sola base di codice, 4 app: si sceglie con --mode (utenti | responsabili | stazione | admin).
const APPS = {
  utenti: { name: 'Sicurezza di Quartiere', short: 'Sicurezza di Quartiere', color: '#1565c0', port: 5173 },
  responsabili: { name: 'Segnalazioni – Responsabili', short: 'Responsabili', color: '#2e7d32', port: 5174 },
  stazione: { name: 'Segnalazioni – Stazione operativa', short: 'Stazione', color: '#c62828', port: 5175 },
  admin: { name: 'Segnalazioni – Super admin', short: 'Admin', color: '#4527a0', port: 5176 },
};

const fbVersion = JSON.parse(readFileSync('node_modules/firebase/package.json', 'utf8')).version;
const pkgVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;

function appFiles(app, meta, fbConfig) {
  const manifest = JSON.stringify({
    name: meta.name,
    short_name: meta.short,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: meta.color,
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  });
  // Service worker: riceve le push in background e rende l'app installabile.
  const sw = `importScripts('https://www.gstatic.com/firebasejs/${fbVersion}/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/${fbVersion}/firebase-messaging-compat.js');
firebase.initializeApp(${JSON.stringify(fbConfig)});
firebase.messaging();
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow('/'))));
});
`;
  const files = {
    '/manifest.webmanifest': ['application/manifest+json', manifest],
    '/firebase-messaging-sw.js': ['text/javascript', sw],
  };
  return {
    name: 'app-files',
    transformIndexHtml: (html) => html.replaceAll('__APP_NAME__', meta.name).replaceAll('__APP_COLOR__', meta.color),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const f = files[(req.url || '').split('?')[0]];
        if (!f) return next();
        res.setHeader('Content-Type', f[0]);
        res.end(f[1]);
      });
    },
    generateBundle() {
      for (const [name, [, source]] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName: name.slice(1), source });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const app = APPS[mode] ? mode : 'utenti';
  const meta = APPS[app];
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const fbConfig = {
    apiKey: env.VITE_FB_API_KEY,
    authDomain: env.VITE_FB_AUTH_DOMAIN,
    projectId: env.VITE_FB_PROJECT_ID,
    storageBucket: env.VITE_FB_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FB_MESSAGING_SENDER_ID,
    appId: env.VITE_FB_APP_ID,
  };
  return {
    plugins: [react(), appFiles(app, meta, fbConfig)],
    resolve: {
      alias: {
        '@app': path.resolve('src/apps', app),
        '@shared': path.resolve('src/shared'),
      },
    },
    define: { __APP__: JSON.stringify({ key: app, name: meta.name, short: meta.short, version: pkgVersion, built: new Date().toISOString().slice(0, 10) }) },
    build: { outDir: `dist/${app}`, emptyOutDir: true, chunkSizeWarningLimit: 1500 },
    server: { port: meta.port },
  };
});
