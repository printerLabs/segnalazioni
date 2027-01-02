import { useEffect, useState } from 'react';
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { GateUtenti } from './Gate.jsx';
import { ShellU } from '@shared/ShellU.jsx';
import { ConfermaEsci } from '@shared/ConfermaEsci.jsx';
import { attivaPush } from '@shared/push.js';
import { Megaphone } from '@shared/icons.jsx';
import { Home } from './Home.jsx';
import { Cerca } from './Cerca.jsx';
import { Nuova } from './Nuova.jsx';
import { Avvisi, AvvisiCittadini } from './Avvisi.jsx';
import { Numeri } from './Numeri.jsx';
import { Coordinatori } from './Coordinatori.jsx';
import { Comunicazioni } from './Comunicazioni.jsx';
import { Archivio } from './Archivio.jsx';
import { Impostazioni } from './Impostazioni.jsx';
import { Dettaglio } from './Dettaglio.jsx';
import { ProfiloUtente } from './Profilo.jsx';

function Pagine() {
  const { user } = useAuth();
  const [page, setPage] = useState('home');
  const [comId, setComId] = useState(null);
  const [chiediEsci, setChiediEsci] = useState(false);
  const [avvisoPopup, setAvvisoPopup] = useState(null); // broadcastId ('' = il più recente) o null
  const [avvisoTarget, setAvvisoTarget] = useState(null); // avviso da aprire dopo "Apri Subito"

  useEffect(() => { attivaPush(user.uid).catch(() => {}); }, [user.uid]);

  // Arrivo da un click sulla notifica push: apri la pagina/segnalazione indicata.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const n = p.get('n');
    if (n === 'com' && p.get('c')) { setPage('dettaglio'); setComId(p.get('c')); }
    else if (n === 'avvisi') { setPage('avvisi'); }
    else if (n === 'avvisicitt') { setPage('avvisicitt'); setAvvisoPopup(p.get('b') || ''); }
    if (n) {
      const url = window.location.pathname + window.location.hash;
      window.history.replaceState(window.history.state, '', url);
    }
  }, []);

  // Registra l'ultimo accesso (per rilevare utenti inattivi / probabile disinstallazione).
  useEffect(() => { updateDoc(doc(db, 'users', user.uid), { ultimoAccesso: serverTimestamp() }).catch(() => {}); }, [user.uid]);

  // Tasto "indietro" di sistema: torna alla pagina precedente dentro l'app;
  // quando non c'è più pagina precedente, chiede conferma prima di chiudere.
  useEffect(() => {
    window.history.replaceState({ launch: true }, '');
    window.history.pushState({ page: 'home', comId: null, root: true }, '');
    window.history.pushState({ page: 'home', comId: null }, '');
    const onPop = (e) => {
      const s = e.state;
      if (s && s.root) { setPage('home'); setComId(null); setChiediEsci(true); }
      else if (!s || s.launch) { window.history.back(); }
      else { setPage(s.page || 'home'); setComId(s.comId ?? null); }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const resta = () => { setChiediEsci(false); window.history.pushState({ page: 'home', comId: null }, ''); };
  const esci = () => { setChiediEsci(false); window.history.back(); };

  // Contatori avvisi non letti: icona "Avvisi" (tutti) e voce "Avvisi cittadini" (solo broadcast).
  const avvisi = useQuery(() => query(collection(db, 'avvisi'), where('destUid', '==', user.uid), where('letto', '==', false)), [user.uid]);
  const nonLettiTot = avvisi.docs.length;
  const nonLettiCitt = avvisi.docs.filter((a) => a.broadcast).length;

  const nav = (p, id = null) => {
    setPage(p); setComId(id);
    window.history.pushState({ page: p, comId: id }, '');
  };
  const apri = (id) => nav('dettaglio', id);
  const vai = (p) => nav(p);

  const apriSubito = () => { setAvvisoTarget(avvisoPopup ?? ''); setAvvisoPopup(null); };

  return (
    <ShellU page={page} onNavigate={vai} avvisi={nonLettiTot} avvisiCitt={nonLettiCitt}>
      {page === 'home' && <Home onApriPermessi={() => vai('impostazioni')} />}
      {page === 'cerca' && <Cerca />}
      {page === 'nuova' && <Nuova onDone={() => vai('home')} />}
      {page === 'avvisi' && <Avvisi onOpen={apri} />}
      {page === 'avvisicitt' && <AvvisiCittadini targetId={avvisoTarget} />}
      {page === 'emergenza' && <Numeri />}
      {page === 'coordinatori' && <Coordinatori />}
      {page === 'comunicazioni' && <Comunicazioni />}
      {page === 'archivio' && <Archivio />}
      {page === 'impostazioni' && <Impostazioni />}
      {page === 'profilo' && <ProfiloUtente />}
      {page === 'dettaglio' && comId && <Dettaglio comId={comId} onBack={() => vai('home')} />}
      <ConfermaEsci aperto={chiediEsci} onSi={esci} onNo={resta} />
      {avvisoPopup !== null && (
        <div className="scrim centro" onClick={apriSubito}>
          <div className="dialog avviso-pop" onClick={(e) => e.stopPropagation()}>
            <div className="avviso-pop-ico"><Megaphone size={34} /></div>
            <p className="avviso-pop-tit">Avviso Comunale Importante!!</p>
            <button className="btn blocco" onClick={apriSubito}>Apri Subito</button>
          </div>
        </div>
      )}
    </ShellU>
  );
}

export default function App() {
  return (
    <GateUtenti>
      <Pagine />
    </GateUtenti>
  );
}
