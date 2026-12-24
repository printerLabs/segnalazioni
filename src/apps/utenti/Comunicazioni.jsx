import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Stato } from '@shared/ui.jsx';
import { STAZIONE_NOME } from '@shared/branding.js';
import { dataIt, perData } from '@shared/stati.js';

// Interventi chiusi da SIPOL, diffusi a tutti gli utenti dello stesso comune. Senza dati personali.
export function Comunicazioni() {
  const { profile } = useAuth();
  const comune = profile?.comune || '';
  const { docs, loading, error } = useQuery(
    () => (comune ? query(collection(db, 'comunicazioniComune'), where('comune', '==', comune)) : null),
    [comune]
  );
  const lista = [...docs].sort(perData);
  return (
    <>
      <h2>Comunicazioni</h2>
      <p className="muted small">Interventi conclusi nel tuo comune.</p>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna comunicazione.</Stato>
      {lista.map((c) => (
        <article key={c.id} className="card">
          <header className="card-head"><time>{dataIt(c.createdAt)}</time></header>
          <strong>{c.titolo}</strong>
          <p className="testo" style={{ margin: '.35rem 0 0' }}>{c.testo}</p>
          {c.chiusaNota && <p className="nota"><strong>{STAZIONE_NOME}:</strong> {c.chiusaNota}</p>}
        </article>
      ))}
    </>
  );
}
