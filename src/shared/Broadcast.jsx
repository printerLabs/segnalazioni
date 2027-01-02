import { useState } from 'react';
import { collection, deleteDoc, doc, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from './firebase.js';
import { useAuth } from './auth.jsx';
import { useQuery } from './hooks.js';
import { Allegati, Field, Stato, errore, toast } from './ui.jsx';
import { Allegatore, caricaAllegati } from './media.jsx';
import { dataIt, perData } from './stati.js';
import { Send, Trash2, MapPin, X } from './icons.jsx';

const MAX_DESC = 1000;

// Invio di messaggi broadcast dallo staff.
// ambito 'zona'  -> responsabile: a tutti gli utenti della sua zona.
// ambito 'comune'-> stazione: a tutti gli utenti del comune.
export function Broadcast({ ambito }) {
  const { user, profile } = useAuth();
  const [testo, setTesto] = useState('');
  const [files, setFiles] = useState([]);
  const [coord, setCoord] = useState(null);
  const [busy, setBusy] = useState(false);
  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'broadcast'), where('autoreUid', '==', user.uid)), [user.uid]
  );
  const lista = [...docs].sort(perData);

  const tagPosizione = () => {
    if (!navigator.geolocation) return toast('Geolocalizzazione non disponibile.');
    toast('Rilevamento posizione…');
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoord({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) }),
      () => toast('Impossibile ottenere la posizione. Controlla i permessi.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const invia = async (e) => {
    e.preventDefault();
    const t = testo.trim();
    if (!t) return;
    let data = {
      ambito, testo: t, autoreUid: user.uid,
      autoreNome: `${profile?.nome || ''} ${profile?.cognome || ''}`.trim(),
      coordinate: coord,
      createdAt: serverTimestamp(),
    };
    if (ambito === 'zona') {
      if (!profile?.zona) { toast('Nessuna zona assegnata.'); return; }
      data = { ...data, zona: profile.zona, zonaNome: profile.zonaNome || '', comune: profile.comune || '', comuneNome: profile.comuneNome || '' };
    } else {
      if (!profile?.comune) { toast('Nessun comune assegnato.'); return; }
      data = { ...data, comune: profile.comune, comuneNome: profile.comuneNome || '', zona: '', zonaNome: '' };
    }
    setBusy(true);
    try {
      const docRef = doc(collection(db, 'broadcast'));
      const allegati = await caricaAllegati('broadcastAllegati', docRef.id, files);
      await setDoc(docRef, { ...data, allegati });
      setTesto(''); setFiles([]); setCoord(null);
      toast('Messaggio inviato.');
    } catch (err) { errore(err); }
    setBusy(false);
  };

  const elimina = (id) => deleteDoc(doc(db, 'broadcast', id)).catch(errore);

  return (
    <>
      <form className="card" onSubmit={invia}>
        <h2>{ambito === 'zona' ? 'Comunica ai tuoi utenti' : 'Comunica al comune'}</h2>
        <p className="muted small">
          {ambito === 'zona'
            ? 'Il messaggio arriva a tutti gli utenti della tua zona.'
            : 'Il messaggio arriva a tutti gli utenti del tuo comune.'}
        </p>

        <Field label={`Messaggio (max ${MAX_DESC} caratteri)`}>
          <textarea required maxLength={MAX_DESC} rows={3} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="scrivi l'avviso…" />
        </Field>
        <div className="small muted" style={{ textAlign: 'right', marginTop: '-.5rem' }}>{testo.length}/{MAX_DESC}</div>

        <div className="gruppo gruppo-indirizzo">
          <div className="gruppo-tit">Posizione (facoltativa)</div>
          <div className="row" style={{ alignItems: 'center', gap: '.5rem' }}>
            <button type="button" className="btn ghost small" onClick={tagPosizione}><MapPin size={15} /> Posizione GPS</button>
            {coord && (
              <span className="small">
                <a href={`https://maps.google.com/?q=${coord.lat},${coord.lng}`} target="_blank" rel="noreferrer">{coord.lat}, {coord.lng}</a>
                {' '}<button type="button" className="icon" aria-label="Rimuovi posizione" onClick={() => setCoord(null)}><X size={14} /></button>
              </span>
            )}
          </div>
        </div>

        <Allegatore files={files} setFiles={setFiles} />

        <div className="row" style={{ marginTop: '1rem' }}>
          <button className="btn" disabled={busy}><Send size={16} /> {busy ? 'Invio…' : 'Invia a tutti'}</button>
        </div>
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
          <div className="bc-conta small">
            <span className="bc-chip">Ricevuto da <b>{b.inviati ?? '—'}</b></span>
            <span className="bc-chip bc-visto">Visto da <b>{b.visti ?? 0}</b></span>
          </div>
          <p className="testo" style={{ margin: '.35rem 0 0' }}>{b.testo}</p>
          {b.coordinate && <div className="small"><MapPin size={13} /> <a href={`https://maps.google.com/?q=${b.coordinate.lat},${b.coordinate.lng}`} target="_blank" rel="noreferrer">{b.coordinate.lat}, {b.coordinate.lng}</a></div>}
          <Allegati items={b.allegati} />
        </article>
      ))}
    </>
  );
}
