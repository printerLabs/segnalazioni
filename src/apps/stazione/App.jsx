import { useEffect, useState } from 'react';
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { Shell } from '@shared/Shell.jsx';
import { Account } from '@shared/Account.jsx';
import { Autore } from '@shared/Autore.jsx';
import { UtenzaForm, UtenzeTable } from '@shared/Utenze.jsx';
import { attivaPush } from '@shared/push.js';
import { Badge, ComCard, Field, Stato, Tabs, errore } from '@shared/ui.jsx';
import { perData, STATI_STAZ } from '@shared/stati.js';

const MENU = { comunicazioni: 'Comunicazioni', responsabili: 'Responsabili', account: 'Account' };

function Comunicazione({ c }) {
  const { user } = useAuth();
  const [nota, setNota] = useState(c.notaStazione || '');
  const chiusura = c.statoStazione === 'presa_in_carico';

  const avanza = (e) => {
    e.preventDefault();
    updateDoc(doc(db, 'comunicazioni', c.id), {
      statoStazione: chiusura ? 'chiusa' : 'presa_in_carico',
      notaStazione: nota.trim(),
      stazioneUid: user.uid,
      updatedAt: serverTimestamp(),
    }).catch(errore);
  };

  return (
    <ComCard c={c} badge={<Badge stato={c.statoStazione} />}>
      <Autore uid={c.uid} />
      {c.statoStazione === 'chiusa'
        ? c.notaStazione && <p className="nota"><strong>Descrizione:</strong> {c.notaStazione}</p>
        : (
          <form style={{ marginTop: '.75rem' }} onSubmit={avanza}>
            <Field label={chiusura ? 'Breve descrizione della chiusura (visibile a tutti)' : 'Breve descrizione (facoltativa, visibile a tutti)'}>
              <input required={chiusura} maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} />
            </Field>
            <button className="btn">{chiusura ? 'Chiudi' : 'Prendi in carico'}</button>
          </form>
        )}
    </ComCard>
  );
}

function Comunicazioni() {
  const [tab, setTab] = useState('nuova');
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('statoStazione', '==', tab)), [tab]);
  const lista = [...docs].sort(perData);
  return (
    <>
      <Tabs tabs={STATI_STAZ} value={tab} onChange={setTab} />
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna comunicazione.</Stato>
      {lista.map((c) => <Comunicazione key={c.id} c={c} />)}
    </>
  );
}

function Responsabili() {
  const [form, setForm] = useState(false);
  const { docs, loading, error } = useQuery(() => query(collection(db, 'users'), where('role', '==', 'responsabile')), []);
  return (
    <>
      <button className="btn" style={{ marginBottom: '1rem' }} onClick={() => setForm(true)}>+ Nuovo responsabile</button>
      <Stato loading={loading} error={error} vuoto={!docs.length}>Nessun responsabile.</Stato>
      {docs.length > 0 && <UtenzeTable utenze={docs} />}
      {form && <UtenzaForm ruoli={['responsabile']} onClose={() => setForm(false)} />}
    </>
  );
}

function Pagine() {
  const { user } = useAuth();
  const [page, setPage] = useState('comunicazioni');
  useEffect(() => {
    attivaPush(user.uid).catch(() => {});
  }, [user.uid]);
  return (
    <Shell menu={MENU} page={page} onNavigate={setPage}>
      {page === 'comunicazioni' && <Comunicazioni />}
      {page === 'responsabili' && <Responsabili />}
      {page === 'account' && <Account />}
    </Shell>
  );
}

export default function App() {
  return (
    <LoginGate roles={['stazione']}>
      <Pagine />
    </LoginGate>
  );
}
