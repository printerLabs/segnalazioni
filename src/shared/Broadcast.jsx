import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, query, serverTimestamp, where } from 'firebase/firestore';
import { db } from './firebase.js';
import { useAuth } from './auth.jsx';
import { useQuery } from './hooks.js';
import { Field, Stato, errore, toast } from './ui.jsx';
import { GeoSelects } from './Geo.jsx';
import { dataIt, perData } from './stati.js';
import { Send, Trash2 } from './icons.jsx';

// Invio di messaggi broadcast dallo staff.
// ambito 'zona'  -> responsabile: a tutti gli utenti della sua zona.
// ambito 'comune'-> stazione: a tutti gli utenti del comune scelto.
export function Broadcast({ ambito }) {
  const { user, profile } = useAuth();
  const [testo, setTesto] = useState('');
  const [geo, setGeo] = useState({});
  const [busy, setBusy] = useState(false);
  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'broadcast'), where('autoreUid', '==', user.uid)), [user.uid]
  );
  const lista = [...docs].sort(perData);

  const invia = async (e) => {
    e.preventDefault();
    const t = testo.trim();
    if (!t) return;
    let data = {
      ambito, testo: t, autoreUid: user.uid,
      autoreNome: `${profile?.nome || ''} ${profile?.cognome || ''}`.trim(),
      createdAt: serverTimestamp(),
    };
    if (ambito === 'zona') {
      if (!profile?.zona) { toast('Nessuna zona assegnata.'); return; }
      data = { ...data, zona: profile.zona, zonaNome: profile.zonaNome || '', comune: profile.comune || '', comuneNome: profile.comuneNome || '' };
    } else {
      if (!geo.comune) { toast('Seleziona il comune.'); return; }
      data = { ...data, comune: geo.comune, comuneNome: geo.comuneNome || '', zona: '', zonaNome: '' };
    }
    setBusy(true);
    try { await addDoc(collection(db, 'broadcast'), data); setTesto(''); toast('Messaggio inviato.'); }
    catch (err) { errore(err); }
    setBusy(false);
  };

  const elimina = (id) => deleteDoc(doc(db, 'broadcast', id)).catch(errore);

  return (
    <>
      <h2>{ambito === 'zona' ? 'Comunica ai tuoi utenti' : 'Comunica al comune'}</h2>
      <p className="muted small">
        {ambito === 'zona'
          ? 'Il messaggio arriva a tutti gli utenti della tua zona.'
          : 'Il messaggio arriva a tutti gli utenti del comune scelto.'}
      </p>
      <form className="card" onSubmit={invia}>
        {ambito === 'comune' && <GeoSelects value={geo} onChange={setGeo} />}
        <Field label="Messaggio">
          <textarea rows={3} maxLength={1000} required value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="scrivi l'avviso…" />
        </Field>
        <button className="btn" disabled={busy}><Send size={16} /> Invia a tutti</button>
      </form>

      <h3 style={{ marginTop: '1rem' }}>Inviati</h3>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun messaggio inviato.</Stato>
      {lista.map((b) => (
        <article key={b.id} className="card">
          <header className="card-head">
            <time>{dataIt(b.createdAt)}</time>
            <button className="icon" aria-label="Elimina" onClick={() => elimina(b.id)}><Trash2 size={16} /></button>
          </header>
          <div className="muted small">{b.ambito === 'zona' ? `Zona: ${b.zonaNome || b.zona}` : `Comune: ${b.comuneNome || b.comune}`}</div>
          <p className="testo" style={{ margin: '.35rem 0 0' }}>{b.testo}</p>
        </article>
      ))}
    </>
  );
}
