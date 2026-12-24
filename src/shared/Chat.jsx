import { useEffect, useState } from 'react';
import { addDoc, collection, doc, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { useAuth } from './auth.jsx';
import { useQuery } from './hooks.js';
import { Stato, errore } from './ui.jsx';
import { Send, Check, CheckCheck } from './icons.jsx';
import { STAZIONE_NOME } from './branding.js';
import { dataIt } from './stati.js';

const NOMI = { utente: 'Utente', zona: 'Responsabile', sipol: STAZIONE_NOME };

// Chat di una segnalazione. `mio` = ruolo di chi scrive ('utente' | 'zona' | 'sipol').
// Spunte: ✓ inviato/ricevuto, ✓✓ messaggio visto.
export function Chat({ comId, mio, puoScrivere, avvisoChiuso }) {
  const { user } = useAuth();
  const { docs, loading } = useQuery(
    () => query(collection(db, 'comunicazioni', comId, 'messaggi'), orderBy('createdAt')),
    [comId]
  );
  const [testo, setTesto] = useState('');
  const [busy, setBusy] = useState(false);

  // Conferma di lettura: segno "visti" i messaggi ricevuti dagli altri.
  useEffect(() => {
    for (const m of docs) {
      if (m.da !== mio && !m.letto) {
        updateDoc(doc(db, 'comunicazioni', comId, 'messaggi', m.id), { letto: true }).catch(() => {});
      }
    }
  }, [docs, mio, comId]);

  const invia = async (e) => {
    e.preventDefault();
    if (!testo.trim()) return;
    setBusy(true);
    try {
      await addDoc(collection(db, 'comunicazioni', comId, 'messaggi'), {
        da: mio, autoreUid: user.uid, testo: testo.trim(), letto: false, createdAt: serverTimestamp(),
      });
      setTesto('');
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <>
      <Stato loading={loading} vuoto={!docs.length}>Nessun messaggio.</Stato>
      <div className="chat">
        {docs.map((m) => (
          <div key={m.id} className={`msg ${m.da === mio ? 'me' : 'altro'}`}>
            {m.da !== mio && <div className="who">{NOMI[m.da] || m.da}</div>}
            <div>{m.testo}</div>
            <div className="when">
              {dataIt(m.createdAt)}
              {m.da === mio && (
                <span className={`spunte ${m.letto ? 'letto' : ''}`}>
                  {m.letto ? <CheckCheck size={14} /> : <Check size={14} />}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      {puoScrivere ? (
        <form className="chat-input" onSubmit={invia}>
          <input placeholder="scrivi…" value={testo} onChange={(e) => setTesto(e.target.value)} />
          <button className="send" disabled={busy} aria-label="Invia"><Send size={18} /></button>
        </form>
      ) : (
        <p className="muted small">{avvisoChiuso || 'Conversazione non ancora disponibile.'}</p>
      )}
    </>
  );
}
