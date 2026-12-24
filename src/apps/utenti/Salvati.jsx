import { collection } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Stato } from '@shared/ui.jsx';
import { Bookmark, ChevronRight } from '@shared/icons.jsx';
import { dataIt, perData } from '@shared/stati.js';

export function Salvati({ onOpen }) {
  const { user } = useAuth();
  const { docs, loading, error } = useQuery(() => collection(db, 'users', user.uid, 'salvati'), [user.uid]);
  const lista = [...docs].sort(perData);
  return (
    <>
      <h2>Salvati</h2>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun elemento salvato.</Stato>
      {lista.map((s) => (
        <button key={s.id} className="listrow" onClick={() => onOpen(s.comId)}>
          <span className="ico"><Bookmark size={20} /></span>
          <span className="main">
            <span className="t">{s.evento || 'Segnalazione'}</span>
            <span className="s">{dataIt(s.createdAt)}</span>
          </span>
          <ChevronRight size={18} color="#b8c0cc" />
        </button>
      ))}
    </>
  );
}
