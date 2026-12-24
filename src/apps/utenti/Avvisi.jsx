import { useEffect } from 'react';
import { collection, doc, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Stato } from '@shared/ui.jsx';
import { Bell, ChevronRight } from '@shared/icons.jsx';
import { dataIt, perData } from '@shared/stati.js';

export function Avvisi({ onOpen }) {
  const { user } = useAuth();
  const { docs, loading, error } = useQuery(() => query(collection(db, 'avvisi'), where('destUid', '==', user.uid)), [user.uid]);
  const lista = [...docs].sort(perData);

  // Segna come letti gli avvisi non letti alla visualizzazione.
  useEffect(() => {
    for (const a of docs) if (!a.letto) updateDoc(doc(db, 'avvisi', a.id), { letto: true }).catch(() => {});
  }, [docs]);

  return (
    <>
      <h2>Avvisi</h2>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun avviso.</Stato>
      {lista.map((a) => (
        <button key={a.id} className="listrow" onClick={() => a.comId && onOpen(a.comId)}>
          <span className="ico"><Bell size={20} /></span>
          <span className="main">
            <span className="t">{a.titolo}</span>
            <span className="s">{a.testo}</span>
            <span className="s">{dataIt(a.createdAt)}</span>
          </span>
          {a.comId && <ChevronRight size={18} color="#b8c0cc" />}
        </button>
      ))}
    </>
  );
}
