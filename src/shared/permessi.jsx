import { useEffect, useState } from 'react';
import { useAuth } from './auth.jsx';
import { attivaPush } from './push.js';
import { errore, toast } from './ui.jsx';
import { MapPin, Bell, Check, TriangleAlert, X, RefreshCw } from './icons.jsx';

// Stato dei permessi del dispositivo (posizione + notifiche).
export function usePermessi() {
  const [gps, setGps] = useState('unknown');
  const [notif, setNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  useEffect(() => {
    let st;
    if (navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' })
        .then((s) => { st = s; setGps(s.state); s.onchange = () => setGps(s.state); })
        .catch(() => setGps('unknown'));
    }
    return () => { if (st) st.onchange = null; };
  }, []);
  return { gps, setGps, notif, setNotif };
}

// Mancano autorizzazioni note (non ancora concesse)?
export function permessiMancanti({ gps, notif }) {
  const gpsNo = gps === 'prompt' || gps === 'denied';
  const notifNo = notif === 'default' || notif === 'denied';
  return gpsNo || notifNo;
}

// Pulsanti di verifica/attivazione permessi (profilo utente e account staff).
export function PermessiControlli() {
  const { user } = useAuth();
  const { gps, setGps, notif, setNotif } = usePermessi();

  const chiediGps = () => {
    if (!navigator.geolocation) return toast('Posizione non disponibile su questo dispositivo.');
    toast('Richiesta posizione…');
    navigator.geolocation.getCurrentPosition(
      () => { setGps('granted'); toast('Posizione autorizzata.'); },
      (err) => { setGps(err.code === 1 ? 'denied' : 'prompt'); toast('Permesso posizione negato.'); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const chiediNotif = async () => {
    try {
      const r = await attivaPush(user.uid, true);
      setNotif(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
      toast(r === 'granted' ? 'Notifiche attive.' : r === 'non-supportato' ? 'Notifiche non supportate su questo browser.' : 'Permesso notifiche negato.');
    } catch (err) { errore(err); }
  };

  return (
    <fieldset className="gruppo" style={{ marginBottom: '.9rem' }}>
      <div className="gruppo-tit" style={{ marginBottom: '.4rem' }}>Permessi</div>
      <div className="row" style={{ alignItems: 'center', gap: '.6rem' }}>
        <button type="button" className="btn ghost small" disabled={gps === 'granted'} onClick={chiediGps}><MapPin size={15} /> Posizione GPS</button>
        {gps === 'granted' && <span className="perm-ok"><Check size={16} /> Ok</span>}
        {gps === 'denied' && <span className="small" style={{ color: '#b71c1c' }}>Negato: abilita dalle impostazioni</span>}
      </div>
      <div className="row" style={{ alignItems: 'center', gap: '.6rem', marginTop: '.5rem' }}>
        <button type="button" className="btn ghost small" disabled={notif === 'granted' || notif === 'unsupported'} onClick={chiediNotif}><Bell size={15} /> Notifiche app</button>
        {notif === 'granted' && <span className="perm-ok"><Check size={16} /> Ok</span>}
        {notif === 'denied' && <span className="small" style={{ color: '#b71c1c' }}>Negato: abilita dalle impostazioni</span>}
        {notif === 'unsupported' && <span className="small muted">Non supportate</span>}
      </div>
    </fieldset>
  );
}

// Rileva una nuova versione pubblicata e offre il refresh dell'app.
export function AggiornaApp() {
  const [nuova, setNuova] = useState(false);
  useEffect(() => {
    let vivo = true;
    const check = async () => {
      try {
        const r = await fetch('/version.json', { cache: 'no-store' });
        if (!r.ok) return;
        const d = await r.json();
        if (vivo && d.version && d.version !== __APP__.version) setNuova(true);
      } catch { /* offline: riprova dopo */ }
    };
    check();
    const t = setInterval(check, 5 * 60 * 1000);
    const onVis = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  if (!nuova) return null;
  return (
    <div className="aggiorna-banner">
      <RefreshCw size={16} />
      <span>È disponibile una nuova versione dell’app.</span>
      <button type="button" className="btn small" onClick={() => window.location.reload()}>Aggiorna</button>
    </div>
  );
}

// Warning in home se mancano i permessi: tocca per andare alla pagina autorizzazioni.
export function AvvisoPermessi({ onApri }) {
  const perm = usePermessi();
  if (!permessiMancanti(perm)) return null;
  return (
    <button type="button" className="avviso-permessi" onClick={onApri}>
      <TriangleAlert size={18} />
      <span>Autorizzazioni mancanti (notifiche e/o posizione). Tocca per attivarle.</span>
    </button>
  );
}

// Banner per installare la webapp (PWA) quando si apre da browser, non già installata.
export function InstallaBanner() {
  const [evt, setEvt] = useState(null);
  const [ios, setIos] = useState(false);
  const [chiuso, setChiuso] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone;
    if (standalone) { setChiuso(true); return; }
    const h = (e) => { e.preventDefault(); setEvt(e); };
    window.addEventListener('beforeinstallprompt', h);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone) setIos(true);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  if (chiuso || (!evt && !ios)) return null;
  const installa = async () => {
    if (!evt) return;
    evt.prompt();
    await evt.userChoice;
    setEvt(null); setChiuso(true);
  };

  return (
    <div className="installa-banner">
      <span>
        {ios
          ? 'Installa l\u2019app: tocca Condividi e poi “Aggiungi a schermata Home”.'
          : 'Installa la webapp per un accesso più rapido.'}
      </span>
      {!ios && <button type="button" className="btn small" onClick={installa}>Installa</button>}
      <button type="button" className="icon" aria-label="Chiudi" onClick={() => setChiuso(true)}><X size={16} /></button>
    </div>
  );
}
