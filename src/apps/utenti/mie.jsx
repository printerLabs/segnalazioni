import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { StatoBadge, Consegna } from '@shared/icons.jsx';
import { dataBreve, perData } from '@shared/stati.js';

// Le segnalazioni dell'utente corrente.
export function useMie() {
  const { user } = useAuth();
  const q = useQuery(() => query(collection(db, 'comunicazioni'), where('uid', '==', user.uid)), [user.uid]);
  return { ...q, lista: [...q.docs].sort(perData) };
}

// Riga-scheda di una segnalazione nelle liste (Home, Cerca, Salvati).
export function MiaCard({ c, onOpen }) {
  return (
    <article className="card" role="button" tabIndex={0} onClick={() => onOpen(c.id)}
      onKeyDown={(e) => (e.key === 'Enter' ? onOpen(c.id) : null)} style={{ cursor: 'pointer' }}>
      <header className="card-head">
        <time>{dataBreve(c.createdAt)}</time>
        <span className="row" style={{ gap: '.4rem' }}>
          <Consegna consegna={c.consegna} />
          <StatoBadge stato={c.stato} />
        </span>
      </header>
      <strong>{c.titolo}</strong>
      {c.motivoNome && <div className="muted small">{c.motivoNome}</div>}
      <p className="testo" style={{ margin: '.35rem 0 0' }}>{c.testo?.length > 120 ? `${c.testo.slice(0, 117)}…` : c.testo}</p>
    </article>
  );
}
