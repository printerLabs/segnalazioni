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
      else { await setDoc(r, { comId, evento: c.evento || '', createdAt: serverTimestamp() }); setSalvato(true); toast('Salvato.'); }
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
        <h2 style={{ margin: '.2rem 0' }}>{c.evento}</h2>
        {c.descrizioneStd && <p className="muted small">{c.descrizioneStd}</p>}
        {c.targa && <div className="small"><strong>Targa:</strong> {c.targa}</div>}
        {(c.marca || c.modello || c.colore) && <div className="small"><strong>Veicolo:</strong> {[c.marca, c.modello, c.colore].filter(Boolean).join(' ')}</div>}
        {c.indirizzo && <div className="muted small"><MapPin size={13} /> {c.indirizzo}</div>}
        {c.coordinate && <div className="small"><MapPin size={13} /> <a href={`https://maps.google.com/?q=${c.coordinate.lat},${c.coordinate.lng}`} target="_blank" rel="noreferrer">{c.coordinate.lat}, {c.coordinate.lng}</a></div>}
        <p className="testo">{c.testo}</p>
        <Allegati items={c.allegati} />
        <div style={{ marginTop: '.5rem' }}><StatoBadge c={c} /></div>
        {c.stato === 'rifiutato' && c.motivoRifiuto && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
        {c.stato === 'chiuso' && c.chiusaNota && <p className="nota"><strong>{STAZIONE_NOME}:</strong> {c.chiusaNota}</p>}
      </article>

      <h3>Conversazione</h3>
      <Chat comId={comId} mio="utente" puoScrivere={c.consegna === 'visualizzato' || c.stato === 'chiuso'}
        avvisoChiuso="La conversazione si apre quando il responsabile prende visione della segnalazione." />
    </>
  );
}
