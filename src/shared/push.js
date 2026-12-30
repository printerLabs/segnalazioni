import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { app, db } from './firebase.js';
import { toast } from './ui.jsx';

let listening = false;

// Registra il dispositivo per le notifiche push. Con `ask` chiede il permesso (serve un click dell'utente).
export async function attivaPush(uid, ask = false) {
  if (!(await isSupported()) || !('Notification' in window)) return 'non-supportato';
  if (Notification.permission === 'default' && ask) await Notification.requestPermission();
  if (Notification.permission !== 'granted') return Notification.permission;

  const messaging = getMessaging(app);
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const token = await getToken(messaging, {
    vapidKey: import.meta.env.VITE_FB_VAPID_KEY,
    serviceWorkerRegistration: reg,
  });
  if (token) await updateDoc(doc(db, 'users', uid), { fcmTokens: arrayUnion(token) });

  if (!listening) {
    listening = true;
    // App aperta: la notifica di sistema non compare, mostriamo un avviso in pagina.
    onMessage(messaging, (m) => {
      const d = m.data || m.notification || {};
      toast(`${d.title || ''} ${d.body || ''}`.trim());
    });
  }
  return 'granted';
}
