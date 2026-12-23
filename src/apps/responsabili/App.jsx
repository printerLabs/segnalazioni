import { useEffect, useState } from 'react';
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { Shell } from '@shared/Shell.jsx';
import { Account } from '@shared/Account.jsx';
import { Richieste } from './Richieste.jsx';
import { Autore } from '@shared/Autore.jsx';
import { UtenzeTable } from '@shared/Utenze.jsx';
import { attivaPush } from '@shared/push.js';
import { Badge, ComCard, Field, Stato, Tabs, errore } from '@shared/ui.jsx';
import { luogo, perData } from '@shared/stati.js';

const MENU = { messaggi: 'Messaggi', richieste: 'Richieste', utenti: 'Utenti della zona', account: 'Account' };
const FILTRI = { daFare: 'Da valutare', trasmesso: 'Trasmessi', rifiutato: 'Rifiutati', tutti: 'Tutti' };

function Messaggio({ c }) {
  const { user } = useAuth();
  const [rifiuto, setRifiuto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const aperto = c.statoResponsabile === 'inviato' || c.statoResponsabile === 'visto';

  const aggiorna = (data) =>
    updateDoc(doc(db, 'comunicazioni', c.id), { ...data, responsabileUid: user.uid, updatedAt: serverTimestamp() }).catch(errore);

  return (
    <ComCard c={c} badge={<span className="row"><Badge stato={c.statoResponsabile} /><Badge stato={c.statoStazione} /></span>}>
      <Autore uid={c.uid} />
      {c.statoResponsabile === 'rifiutato' && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
      {aperto && !rifiuto && (
        <div className="row" style={{ marginTop: '.75rem' }}>
          {c.statoResponsabile === 'inviato' && <button className="btn ghost" onClick={() => aggiorna({ statoResponsabile: 'visto' })}>Segna come visto</button>}
          <button className="btn" onClick={() => aggiorna({ statoResponsabile: 'trasmesso', statoStazione: 'nuova' })}>Trasmetti alla stazione</button>
          <button className="btn danger" onClick={() => setRifiuto(true)}>Rifiuta</button>
        </div>
      )}
      {aperto && rifiuto && (
        <form style={{ marginTop: '.75rem' }} onSubmit={(e) => { e.preventDefault(); aggiorna({ statoResponsabile: 'rifiutato', motivoRifiuto: motivo.trim() }); }}>
          <Field label="Motivo del rifiuto (visibile all'utente)">
            <input required maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Field>
          <div className="row">
            <button className="btn danger">Conferma rifiuto</button>
            <button type="button" className="btn ghost" onClick={() => setRifiuto(false)}>Annulla</button>
          </div>
        </form>
      )}
    </ComCard>
  );
}

function Messaggi({ zona }) {
  const [filtro, setFiltro] = useState('daFare');
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('zona', '==', zona)), [zona]);
  const lista = docs
    .filter((c) => filtro === 'tutti' || (filtro === 'daFare' ? ['inviato', 'visto'].includes(c.statoResponsabile) : c.statoResponsabile === filtro))
    .sort(perData);
  return (
    <>
      <Tabs tabs={FILTRI} value={filtro} onChange={setFiltro} />
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun messaggio.</Stato>
      {lista.map((c) => <Messaggio key={c.id} c={c} />)}
    </>
  );
}

function UtentiZona({ zona }) {
  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'users'), where('zona', '==', zona), where('role', '==', 'utente')),
    [zona]
  );
  return (
    <>
      <Stato loading={loading} error={error} vuoto={!docs.length}>Nessun utente in questa zona.</Stato>
      {docs.length > 0 && <UtenzeTable utenze={docs} />}
    </>
  );
}

function Pagine() {
  const { user, profile } = useAuth();
  const [page, setPage] = useState('messaggi');
  useEffect(() => {
    attivaPush(user.uid).catch(() => {});
  }, [user.uid]);
  const zona = profile?.zona;
  return (
    <Shell menu={MENU} page={page} onNavigate={setPage}>
      {page !== 'account' && (zona
        ? <p className="muted small">Zona: <strong>{luogo(profile)}</strong></p>
        : <p className="card">Nessuna zona assegnata: contatta la stazione operativa.</p>)}
      {page === 'messaggi' && zona && <Messaggi zona={zona} />}
      {page === 'richieste' && zona && <Richieste zona={zona} />}
      {page === 'utenti' && zona && <UtentiZona zona={zona} />}
      {page === 'account' && <Account />}
    </Shell>
  );
}

export default function App() {
  return (
    <LoginGate roles={['responsabile']}>
      <Pagine />
    </LoginGate>
  );
}
