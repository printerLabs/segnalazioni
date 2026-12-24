import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDoc, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Allegati, Stato, errore, toast } from '@shared/ui.jsx';
import { StatoBadge, Consegna, Send, Bookmark, MapPin, ChevronRight } from '@shared/icons.jsx';
import { STAZIONE_NOME } from '@shared/branding.js';
import { dataIt, dataBreve } from '@shared/stati.js';

function Chat({ comId, puoScrivere }) {
  const { user } = useAuth();
  const { docs, loading } = useQuery(
    () => query(collection(db, 'comunicazioni', comId, 'messaggi'), orderBy('createdAt')),
    [comId]
  );
  const [testo, setTesto] = useState('');
  const [busy, setBusy] = useState(false);

  const chi = (m) => (m.da === 'utente' ? 'Tu' : m.da === 'sipol' ? STAZIONE_NOME : 'Responsabile');

  const invia = async (e) => {
    e.preventDefault();
    if (!testo.trim()) return;
    setBusy(true);
    try {
      await addDoc(collection(db, 'comunicazioni', comId, 'messaggi'), {
        da: 'utente', autoreUid: user.uid, testo: testo.trim(), createdAt: serverTimestamp(),
      });
      setTesto('');
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <>
      <h3>Conversazione</h3>
      <Stato loading={loading} vuoto={!docs.length}>Nessun messaggio.</Stato>
      <div className="chat">
        {docs.map((m) => (
          <div key={m.id} className={`msg ${m.da === 'utente' ? 'me' : 'altro'}`}>
            {m.da !== 'utente' && <div className="who">{chi(m)}</div>}
            <div>{m.testo}</div>
            <div className="when">{dataIt(m.createdAt)}</div>
          </div>
        ))}
      </div>
      {puoScrivere ? (
        <form className="chat-input" onSubmit={invia}>
          <input placeholder="scrivi…" value={testo} onChange={(e) => setTesto(e.target.value)} />
          <button className="send" disabled={busy} aria-label="Invia"><Send size={18} /></button>
        </form>
      ) : (
        <p className="muted small">La conversazione si apre quando il responsabile accetta la segnalazione.</p>
      )}
    </>
  );
}

export function Dettaglio({ comId, onBack }) {
  const { user } = useAuth();
  const [c, setC] = useState(undefined);
  const [salvato, setSalvato] = useState(false);

  useEffect(() => {
    getDoc(doc(db, 'comunicazioni', comId)).then((s) => setC(s.exists() ? { id: s.id, ...s.data() } : null)).catch(errore);
    getDoc(doc(db, 'users', user.uid, 'salvati', comId)).then((s) => setSalvato(s.exists())).catch(() => {});
  }, [comId, user.uid]);

  const toggleSalva = async () => {
    const r = doc(db, 'users', user.uid, 'salvati', comId);
    try {
      if (salvato) { await deleteDoc(r); setSalvato(false); toast('Rimosso dai salvati.'); }
      else { await setDoc(r, { comId, titolo: c.titolo || '', createdAt: serverTimestamp() }); setSalvato(true); toast('Salvato.'); }
    } catch (err) { errore(err); }
  };

  if (c === undefined) return <p className="muted">Caricamento…</p>;
  if (c === null) return <p className="card">Segnalazione non trovata.</p>;

  return (
    <>
      <button className="link" onClick={onBack}>‹ Indietro</button>
      <article className="card">
        <header className="card-head">
          <time>{dataBreve(c.createdAt)}</time>
          <span className="row" style={{ gap: '.4rem' }}>
            <Consegna consegna={c.consegna} />
            <button className="icon" aria-label={salvato ? 'Togli dai salvati' : 'Salva'} onClick={toggleSalva}>
              <Bookmark size={18} fill={salvato ? 'currentColor' : 'none'} color={salvato ? 'var(--primary)' : 'currentColor'} />
            </button>
          </span>
        </header>
        <h2 style={{ margin: '.2rem 0' }}>{c.titolo}</h2>
        {c.motivoNome && <div className="muted small">{c.motivoNome}</div>}
        {c.indirizzo && <div className="muted small"><MapPin size={13} /> {c.indirizzo}</div>}
        <p className="testo">{c.testo}</p>
        <Allegati items={c.allegati} />
        <div style={{ marginTop: '.5rem' }}><StatoBadge stato={c.stato} /></div>
        {c.stato === 'rifiutato' && c.motivoRifiuto && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
        {c.stato === 'chiuso' && c.chiusaNota && <p className="nota"><strong>{STAZIONE_NOME}:</strong> {c.chiusaNota}</p>}
      </article>

      <Chat comId={comId} puoScrivere={!!c.accettataZona} />
    </>
  );
}
