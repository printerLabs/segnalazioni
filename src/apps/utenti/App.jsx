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
import { Salvati } from './Salvati.jsx';
import { Impostazioni } from './Impostazioni.jsx';
import { Dettaglio } from './Dettaglio.jsx';
import { ProfiloUtente } from './Profilo.jsx';

function Pagine() {
  const { user } = useAuth();
  const [page, setPage] = useState('home');
  const [comId, setComId] = useState(null);

  useEffect(() => { attivaPush(user.uid).catch(() => {}); }, [user.uid]);

  // Contatore avvisi non letti per la barra in basso.
  const avvisi = useQuery(() => query(collection(db, 'avvisi'), where('destUid', '==', user.uid), where('letto', '==', false)), [user.uid]);

  const apri = (id) => { setComId(id); setPage('dettaglio'); };
  const vai = (p) => { setComId(null); setPage(p); };

  return (
    <ShellU page={page} onNavigate={vai} avvisi={avvisi.docs.length}>
      {page === 'home' && <Home onOpen={apri} onNuova={() => vai('nuova')} />}
      {page === 'cerca' && <Cerca onOpen={apri} />}
      {page === 'nuova' && <Nuova onDone={() => vai('home')} />}
      {page === 'avvisi' && <Avvisi onOpen={apri} />}
      {page === 'emergenza' && <Numeri />}
      {page === 'coordinatori' && <Coordinatori />}
      {page === 'comunicazioni' && <Comunicazioni />}
      {page === 'salvati' && <Salvati onOpen={apri} />}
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
