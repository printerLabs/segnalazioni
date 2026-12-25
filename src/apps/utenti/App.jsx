import { useEffect, useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { GateUtenti } from './Gate.jsx';
import { ShellU } from '@shared/ShellU.jsx';
import { attivaPush } from '@shared/push.js';
import { Home } from './Home.jsx';
import { Cerca } from './Cerca.jsx';
import { Nuova } from './Nuova.jsx';
import { Avvisi } from './Avvisi.jsx';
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

  useEffect(() => { attivaPush(user.uid).catch(() => {}); }, [user.uid]);

  // Tasto "indietro" di sistema: torna alla pagina precedente dentro l'app;
  // se non c'è, resta sulla home senza chiudere l'app.
  useEffect(() => {
    window.history.replaceState({ page: 'home', comId: null, root: true }, '');
    window.history.pushState({ page: 'home', comId: null }, '');
    const onPop = (e) => {
      const s = e.state;
      if (!s || s.root) {
        setPage('home'); setComId(null);
        window.history.pushState({ page: 'home', comId: null }, '');
      } else {
        setPage(s.page || 'home'); setComId(s.comId ?? null);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Contatore avvisi non letti per la barra in basso.
  const avvisi = useQuery(() => query(collection(db, 'avvisi'), where('destUid', '==', user.uid), where('letto', '==', false)), [user.uid]);

  const nav = (p, id = null) => {
    setPage(p); setComId(id);
    window.history.pushState({ page: p, comId: id }, '');
  };
  const apri = (id) => nav('dettaglio', id);
  const vai = (p) => nav(p);

  return (
    <ShellU page={page} onNavigate={vai} avvisi={avvisi.docs.length}>
      {page === 'home' && <Home />}
      {page === 'cerca' && <Cerca />}
      {page === 'nuova' && <Nuova onDone={() => vai('home')} />}
      {page === 'avvisi' && <Avvisi onOpen={apri} />}
      {page === 'emergenza' && <Numeri />}
      {page === 'coordinatori' && <Coordinatori />}
      {page === 'comunicazioni' && <Comunicazioni />}
      {page === 'archivio' && <Archivio />}
      {page === 'impostazioni' && <Impostazioni />}
      {page === 'profilo' && <ProfiloUtente />}
      {page === 'dettaglio' && comId && <Dettaglio comId={comId} onBack={() => vai('home')} />}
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
