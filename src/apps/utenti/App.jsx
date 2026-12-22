import { useEffect, useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { Shell } from '@shared/Shell.jsx';
import { Account } from '@shared/Account.jsx';
import { attivaPush } from '@shared/push.js';
import { Badge, ComCard, Stato } from '@shared/ui.jsx';
import { perData } from '@shared/stati.js';
import { Nuova } from './Nuova.jsx';

const MENU = { home: 'Home', nuova: 'Nuova comunicazione', account: 'Account' };

function Home({ onNuova }) {
  const { user } = useAuth();
  // Copie pubbliche senza dati personali, scritte dalla Cloud Function dopo la presa in carico.
  const pub = useQuery(() => collection(db, 'pubbliche'), []);
  const mie = useQuery(() => query(collection(db, 'comunicazioni'), where('uid', '==', user.uid)), [user.uid]);

  const mieId = new Set(mie.docs.map((c) => c.id));
  const altri = pub.docs.filter((c) => !mieId.has(c.id)).sort(perData);
  const inviate = [...mie.docs].sort(perData);

  return (
    <>
      <button className="btn" onClick={onNuova}>+ Nuova comunicazione</button>

      <h3>Comunicazioni prese in carico</h3>
      <Stato loading={pub.loading} error={pub.error} vuoto={!altri.length}>Nessuna comunicazione.</Stato>
      {altri.map((c) => (
        <ComCard key={c.id} c={c} badge={<Badge stato={c.statoStazione} />}>
          {c.notaStazione && <p className="nota"><strong>Stazione operativa:</strong> {c.notaStazione}</p>}
        </ComCard>
      ))}

      <h3>Le mie comunicazioni</h3>
      <Stato loading={mie.loading} error={mie.error} vuoto={!inviate.length}>Non hai ancora inviato comunicazioni.</Stato>
      {inviate.map((c) => (
        <ComCard key={c.id} c={c} badge={<span className="row"><Badge stato={c.statoResponsabile} /><Badge stato={c.statoStazione} /></span>}>
          {c.statoResponsabile === 'rifiutato' && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
          {c.notaStazione && <p className="nota"><strong>Stazione operativa:</strong> {c.notaStazione}</p>}
        </ComCard>
      ))}
    </>
  );
}

function Pagine() {
  const { user } = useAuth();
  const [page, setPage] = useState('home');
  useEffect(() => {
    attivaPush(user.uid).catch(() => {});
  }, [user.uid]);
  return (
    <Shell menu={MENU} page={page} onNavigate={setPage}>
      {page === 'home' && <Home onNuova={() => setPage('nuova')} />}
      {page === 'nuova' && <Nuova onDone={() => setPage('home')} />}
      {page === 'account' && <Account geoModificabile telefonoFisso />}
    </Shell>
  );
}

export default function App() {
  return (
    <LoginGate roles={['utente']} phone>
      <Pagine />
    </LoginGate>
  );
}
