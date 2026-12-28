import { createRoot } from 'react-dom/client';
import App from '@app/App.jsx';
import { AuthProvider } from '@shared/auth.jsx';
import { Toasts } from '@shared/ui.jsx';
import { PostInstallOverlay, ModaleInstalla } from '@shared/permessi.jsx';
import '@shared/style.css';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => {});
}

// All'apertura o al ritorno in primo piano azzera il pallino sull'icona dell'app.
const pulisciBadge = () => { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); };
pulisciBadge();
window.addEventListener('focus', pulisciBadge);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pulisciBadge(); });

createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <App />
    <Toasts />
    <ModaleInstalla />
    <PostInstallOverlay />
  </AuthProvider>
);
