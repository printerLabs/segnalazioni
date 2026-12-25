import { useEffect } from 'react';
import { collection, doc, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Stato, errore } from '@shared/ui.jsx';
import { Bell, ChevronRight, Trash2 } from '@shared/icons.jsx';
import { dataIt, perData } from '@shared/stati.js';

export function Avvisi({ onOpen }) {
  const { user } = useAuth();
  const { docs, loading, error } = useQuery(() => query(collection(db, 'avvisi'), where('destUid', '==', user.uid)), [user.uid]);
  const lista = [...docs].sort(perData);

  // Segna come letti gli avvisi non letti alla visualizzazione.
  useEffect(() => {
    for (const a of docs) if (!a.letto) updateDoc(doc(db, 'avvisi', a.id), { letto: true }).catch(() => {});
  }, [docs]);

  const cancellaTutti = async () => {
    if (!docs.length || !window.confirm('Cancellare tutti gli avvisi?')) return;
    try {
      const b = writeBatch(db);
      for (const a of docs) b.delete(doc(db, 'avvisi', a.id));
      await b.commit();
    } catch (err) { errore(err); }
  };

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Avvisi</h2>
        {lista.length > 0 && (
          <button className="btn small ghost" onClick={cancellaTutti}><Trash2 size={16} /> Cancella tutti</button>
        )}
      </div>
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
