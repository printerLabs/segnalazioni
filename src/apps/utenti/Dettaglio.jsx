import { useEffect, useState } from 'react';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { Allegati, errore, toast } from '@shared/ui.jsx';
import { Chat } from '@shared/Chat.jsx';
import { StatoBadge, Consegna, Bookmark, MapPin } from '@shared/icons.jsx';
import { STAZIONE_NOME } from '@shared/branding.js';
import { dataBreve } from '@shared/stati.js';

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

      <h3>Conversazione</h3>
      <Chat comId={comId} mio="utente" puoScrivere={!!c.accettataZona}
        avvisoChiuso="La conversazione si apre quando il responsabile accetta la segnalazione." />
    </>
  );
}
