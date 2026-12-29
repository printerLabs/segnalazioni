import { useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { useAuth } from './auth.jsx';
import { attivaPush } from './push.js';
import { errore, toast } from './ui.jsx';
import { APP_NOME } from './branding.js';
import { MapPin, Bell, Check, TriangleAlert, X, RefreshCw, Download, ShieldCheck } from './icons.jsx';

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
  const { user, role } = useAuth();
  const { gps, setGps, notif, setNotif } = usePermessi();

  // Memorizza stato permessi e posizione sul profilo utente (solo ruolo utente).
  const salvaUtente = (dati) => {
    if (role !== 'utente' || !user?.uid) return;
    updateDoc(doc(db, 'users', user.uid), dati).catch(() => {});
  };

  const chiediGps = () => {
    if (!navigator.geolocation) return toast('Posizione non disponibile su questo dispositivo.');
    toast('Richiesta posizione…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps('granted');
        salvaUtente({
          permGps: 'granted',
          posizione: { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy || 0), at: serverTimestamp() },
        });
        toast('Posizione autorizzata e rilevata.');
      },
      (err) => { const st = err.code === 1 ? 'denied' : 'prompt'; setGps(st); salvaUtente({ permGps: st }); toast('Permesso posizione negato.'); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const chiediNotif = async () => {
    try {
      const r = await attivaPush(user.uid, true);
      const st = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
      setNotif(st);
      salvaUtente({ permNotifiche: st });
      toast(r === 'granted' ? 'Notifiche attive.' : r === 'non-supportato' ? 'Notifiche non supportate su questo browser.' : 'Permesso notifiche negato.');
    } catch (err) { errore(err); }
  };

  // Allinea lo stato memorizzato quando l'utente apre la pagina (anche per account già esistenti).
  useEffect(() => {
    if (role !== 'utente') return;
    const dati = {};
    if (notif !== 'unsupported' && notif !== 'unknown') dati.permNotifiche = notif;
    if (gps !== 'unknown') dati.permGps = gps;
    if (Object.keys(dati).length) salvaUtente(dati);
  }, [role, gps, notif]);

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
// Confronto versioni "a.b.c": >0 se x è più recente di y.
function cmpVer(x, y) {
  const a = String(x || '').split('.').map(Number);
  const b = String(y || '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// Svuota le cache e ricarica l'app forzando un URL nuovo (aggira la shell in cache della PWA).
async function applicaAggiornamento(ver) {
  try { if (window.caches) { const k = await caches.keys(); await Promise.all(k.map((n) => caches.delete(n))); } } catch { /* ignora */ }
  try {
    const u = new URL(window.location.href);
    u.searchParams.set('v', ver || String(Date.now()));
    window.location.replace(u.toString());
  } catch {
    window.location.reload();
  }
}

export function AggiornaApp() {
  const [nuova, setNuova] = useState(false);
  const [ver, setVer] = useState('');
  useEffect(() => {
    let vivo = true;
    const check = async () => {
      try {
        // Anti-cache: evita che la CDN/il browser servano un version.json stantio.
        const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!r.ok) return;
        const d = await r.json();
        if (!vivo) return;
        if (d.version && cmpVer(d.version, __APP__.version) > 0) {
          setVer(d.version);
          // Aggiornamento automatico una sola volta per sessione; se non basta, mostra il pulsante.
          const key = `upd:${d.version}`;
          if (!sessionStorage.getItem(key)) {
            sessionStorage.setItem(key, '1');
            applicaAggiornamento(d.version);
          } else {
            setNuova(true);
          }
        } else {
          setNuova(false);
        }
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
      <button type="button" className="btn small" onClick={() => applicaAggiornamento(ver)}>Aggiorna</button>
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

// --- Installazione PWA: cattura l'evento una sola volta a livello di modulo,
// così è disponibile anche se arriva prima del montaggio dei componenti. ---
let promptInstalla = null;
const subInstalla = new Set();
function notificaInstalla() { for (const f of subInstalla) f(); }
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptInstalla = e; notificaInstalla(); });
  window.addEventListener('appinstalled', () => { promptInstalla = null; notificaInstalla(); });
}
function usePromptInstalla() {
  const [, forza] = useState(0);
  useEffect(() => { const f = () => forza((n) => n + 1); subInstalla.add(f); return () => subInstalla.delete(f); }, []);
  return promptInstalla;
}
async function lanciaInstalla() {
  if (!promptInstalla) return false;
  promptInstalla.prompt();
  const r = await promptInstalla.userChoice;
  promptInstalla = null; notificaInstalla();
  return r.outcome === 'accepted';
}

export function appInstallata() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function piattaforma() {
  const ua = navigator.userAgent || '';
  const ios = /iphone|ipad|ipod/i.test(ua) || (/\bMac\b/.test(ua) && navigator.maxTouchPoints > 1);
  const iosSafari = ios && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
  return { ios, iosSafari, iosAltro: ios && !iosSafari, android: /android/i.test(ua) };
}

// Modale con procedura guidata di installazione, adattata alla piattaforma.
export function GuidaInstalla({ onClose }) {
  const evt = usePromptInstalla();
  const p = piattaforma();
  const installa = async () => { const ok = await lanciaInstalla(); if (ok) onClose(); };
  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="card" style={{ maxWidth: 420 }}>
        <h2>Installa l’app</h2>
        {evt && (
          <>
            <p className="small">Tocca <strong>Installa</strong> e conferma: l’app verrà aggiunta alla schermata principale.</p>
            <button className="btn" onClick={installa}><Download size={16} /> Installa ora</button>
          </>
        )}
        {!evt && p.iosSafari && (
          <ol className="guida">
            <li>Tocca l’icona <strong>Condividi</strong> (quadrato con freccia verso l’alto) nella barra di Safari.</li>
            <li>Scorri e scegli <strong>Aggiungi a schermata Home</strong>.</li>
            <li>Conferma con <strong>Aggiungi</strong>.</li>
          </ol>
        )}
        {!evt && p.iosAltro && (
          <p className="small">Per installare l’app su iPhone/iPad apri questo indirizzo con <strong>Safari</strong>, poi usa <strong>Condividi → Aggiungi a schermata Home</strong>.</p>
        )}
        {!evt && !p.ios && (
          <ol className="guida">
            <li>Apri il <strong>menu</strong> del browser (⋮ in alto a destra).</li>
            <li>Scegli <strong>Installa app</strong> oppure <strong>Aggiungi a schermata Home</strong>.</li>
            <li>Conferma l’installazione.</li>
          </ol>
        )}
        <div className="row" style={{ marginTop: '.8rem' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Chiudi</button>
        </div>
      </div>
    </div>
  );
}

// Dopo l'installazione: invita ad aprire l'app installata e a non usare più la scheda del browser.
export function PostInstallOverlay() {
  const [mostra, setMostra] = useState(false);
  useEffect(() => {
    if (appInstallata()) return;
    const h = () => setMostra(true);
    window.addEventListener('appinstalled', h);
    return () => window.removeEventListener('appinstalled', h);
  }, []);
  if (!mostra) return null;
  return (
    <div className="post-install">
      <div className="card">
        <div className="hero"><ShieldCheck size={48} /><h2>App installata</h2></div>
        <p>Apri l’app <strong>{APP_NOME}</strong> dalla <strong>schermata Home</strong> del telefono e usa quella.</p>
        <p className="muted small">Chiudi questa scheda del browser: qui non riceverai le notifiche.</p>
        <button className="btn" onClick={() => { try { window.close(); } catch { /* la scheda può non chiudersi */ } setMostra(false); }}>Ho capito</button>
      </div>
    </div>
  );
}

// Modale bloccante mostrato all'apertura da browser (non già installata).
// Compare a ogni apertura finché l'utente non installa; "Continua nel browser" lo chiude per questa sessione.
let modaleInstallaChiusa = false;
export function ModaleInstalla() {
  const evt = usePromptInstalla();
  const p = piattaforma();
  const [mostra, setMostra] = useState(!appInstallata() && !modaleInstallaChiusa);
  useEffect(() => {
    if (appInstallata()) setMostra(false);
  }, []);
  if (!mostra) return null;
  const chiudi = () => { modaleInstallaChiusa = true; setMostra(false); };
  const installa = async () => { const ok = await lanciaInstalla(); if (ok) chiudi(); };
  return (
    <div className="post-install">
      <div className="card" style={{ maxWidth: 420, textAlign: 'left' }}>
        <div className="hero"><Download size={44} /><h2>Installa l’app</h2></div>
        <p>Installa <strong>{APP_NOME}</strong> sul telefono per aprirla come un’app e ricevere le notifiche.</p>
        {evt && <button className="btn" onClick={installa}><Download size={16} /> Installa</button>}
        {!evt && p.iosSafari && (
          <ol className="guida">
            <li>Tocca <strong>Condividi</strong> (quadrato con freccia) nella barra di Safari.</li>
            <li>Scegli <strong>Aggiungi a schermata Home</strong>.</li>
            <li>Conferma con <strong>Aggiungi</strong>.</li>
          </ol>
        )}
        {!evt && p.iosAltro && (
          <p className="small">Apri questo indirizzo con <strong>Safari</strong>, poi <strong>Condividi → Aggiungi a schermata Home</strong>.</p>
        )}
        {!evt && !p.ios && (
          <ol className="guida">
            <li>Apri il <strong>menu</strong> del browser (⋮).</li>
            <li>Scegli <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong>.</li>
          </ol>
        )}
        <button type="button" className="btn ghost" style={{ marginTop: '.6rem' }} onClick={chiudi}>Continua nel browser</button>
        <p className="muted small" style={{ marginTop: '.6rem' }}>Dopo l’installazione apri l’app dalla schermata Home del telefono.</p>
      </div>
    </div>
  );
}

// Banner persistente in pagina: promemoria per installare, con guida a richiesta.
export function InstallaBanner() {
  const evt = usePromptInstalla();
  const [chiuso, setChiuso] = useState(appInstallata());
  const [guida, setGuida] = useState(false);

  if (chiuso) return null;
  return (
    <>
      <div className="installa-banner">
        <span>Installa la webapp per aprirla come un’app e ricevere le notifiche.</span>
        {evt
          ? <button type="button" className="btn small" onClick={async () => { const ok = await lanciaInstalla(); if (ok) setChiuso(true); }}>Installa</button>
          : <button type="button" className="btn small" onClick={() => setGuida(true)}>Come installare</button>}
        <button type="button" className="icon" aria-label="Chiudi" onClick={() => setChiuso(true)}><X size={16} /></button>
      </div>
      {guida && <GuidaInstalla onClose={() => setGuida(false)} />}
    </>
  );
}
