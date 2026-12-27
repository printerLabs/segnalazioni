import { createRoot } from 'react-dom/client';
import App from '@app/App.jsx';
import { AuthProvider } from '@shared/auth.jsx';
import { Toasts } from '@shared/ui.jsx';
import { PostInstallOverlay, ModaleInstalla } from '@shared/permessi.jsx';
import '@shared/style.css';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => {});
}

createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <App />
    <Toasts />
    <ModaleInstalla />
    <PostInstallOverlay />
  </AuthProvider>
);
