import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { readFileSync } from 'node:fs';

// Una sola base di codice, 4 app: si sceglie con --mode (utenti | responsabili | stazione | admin).
const APPS = {
  utenti: { name: 'SIPOL', short: 'SIPOL', color: '#1565c0', port: 5173 },
  responsabili: { name: 'SIPOL MSR', short: 'SIPOL MSR', color: '#2e7d32', port: 5174 },
  stazione: { name: 'SIPOL CNT', short: 'SIPOL CNT', color: '#c62828', port: 5175 },
  admin: { name: 'SIPOL ADM', short: 'SIPOL ADM', color: '#4527a0', port: 5176 },
};

// Icona di ciascuna app (sfondo colore app, glifo bianco in stile lineare).
function iconaSvg(color, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="${color}"/><g transform="translate(122 122) scale(11.1667)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
}
const SHIELD = '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>';
const ICONS = {
  utenti: iconaSvg('#1565c0', SHIELD + '<path d="m9 12 2 2 4-4"/>'),
  responsabili: iconaSvg('#2e7d32', SHIELD + '<path d="M6.376 18.91a6 6 0 0 1 11.249.003"/><circle cx="12" cy="11" r="4"/>'),
  stazione: iconaSvg('#c62828', '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>'),
  admin: iconaSvg('#4527a0', '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>'),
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
const messaging = firebase.messaging();
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
// Messaggio "data-only" ricevuto con app chiusa: mostra la notifica + pallino sull'icona.
messaging.onBackgroundMessage((payload) => {
  const d = payload.data || {};
  const link = d.link || '/?n=avvisi';
  if (self.navigator && self.navigator.setAppBadge) self.navigator.setAppBadge().catch(() => {});
  return self.registration.showNotification(d.title || 'Avviso', {
    body: d.body || '', icon: d.icon || '/icon.svg', badge: '/badge.svg',
    tag: link, renotify: true, requireInteraction: true,
    vibrate: [180, 80, 180, 80, 240], silent: false, data: { link },
  });
});
// Click sulla notifica: pulisce il pallino, apre (o porta in primo piano) l'app sul messaggio.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  if (self.navigator && self.navigator.clearAppBadge) self.navigator.clearAppBadge().catch(() => {});
  const link = (e.notification.data && e.notification.data.link) || '/?n=avvisi';
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) {
      if ('focus' in c) { try { if (c.navigate) await c.navigate(link); } catch (err) { /* ignora */ } return c.focus(); }
    }
    return self.clients.openWindow(link);
  })());
});
`;
  const files = {
    '/manifest.webmanifest': ['application/manifest+json', manifest],
    '/firebase-messaging-sw.js': ['text/javascript', sw],
    '/icon.svg': ['image/svg+xml', ICONS[app] || ICONS.utenti],
    '/badge.svg': ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2 4 5.5v5.2c0 4.9 3.4 8.2 8 9.3 4.6-1.1 8-4.4 8-9.3V5.5z"/></svg>'],
    '/version.json': ['application/json', JSON.stringify({ version: pkgVersion, built: new Date().toISOString().slice(0, 10) })],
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
