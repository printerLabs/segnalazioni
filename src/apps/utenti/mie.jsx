import { useState } from 'react';
import { collection, deleteDoc, doc, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Allegati, errore, toast } from '@shared/ui.jsx';
import { Chat } from '@shared/Chat.jsx';
import { StatoBadge, Consegna, ChevronDown, FileText, MapPin, Archive, ArchiveRestore } from '@shared/icons.jsx';
import { dataBreve, perData, CLASSE_STATO } from '@shared/stati.js';

// Le segnalazioni dell'utente corrente.
export function useMie() {
  const { user } = useAuth();
  const q = useQuery(() => query(collection(db, 'comunicazioni'), where('uid', '==', user.uid)), [user.uid]);
  return { ...q, lista: [...q.docs].sort(perData) };
}

// Insieme degli id archiviati dall'utente.
export function useArchivio() {
  const { user } = useAuth();
  const { docs } = useQuery(() => collection(db, 'users', user.uid, 'salvati'), [user.uid]);
  return new Set(docs.map((d) => d.id));
}

// Scheda espandibile. Chiusa: data, titolo, descrizione, stato e consegna + Archivia.
// Aperta: dettagli e chat (attiva dopo che il responsabile ha visto).
export function MiaCard({ c, archiviato }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const chatAperta = c.consegna === 'visualizzato' || c.stato === 'chiuso';

  const archivia = async (e) => {
    e.stopPropagation();
    const r = doc(db, 'users', user.uid, 'salvati', c.id);
    try {
      if (archiviato) { await deleteDoc(r); toast('Rimosso dall\u2019archivio.'); }
      else { await setDoc(r, { comId: c.id, createdAt: serverTimestamp() }); toast('Archiviato.'); }
    } catch (err) { errore(err); }
  };

  return (
    <article className={`ecard ${open ? 'open' : ''} ${CLASSE_STATO[c.stato] || ''}`}>
      <div className="ecard-head" role="button" tabIndex={0}
        onClick={() => setOpen((v) => !v)} onKeyDown={(e) => (e.key === 'Enter' ? setOpen((v) => !v) : null)}>
        <span className="ecard-ico"><FileText size={22} /></span>
        <span className="ecard-tt">
          <span className="d">{dataBreve(c.createdAt)} · id: {c.numero ?? '…'}</span>
          <span className="t">{c.evento || 'Segnalazione'}</span>
          <span className="s">{c.testo}</span>
          <span className="ecard-badges">
            <Consegna consegna={c.consegna} size={18} />
            <StatoBadge c={c} />
          </span>
        </span>
        <span className="ecard-actions">
          {(archiviato || c.stato === 'chiuso') && (
            <button className="archivia-btn" onClick={archivia}
              title={archiviato ? 'Rimuovi dall\u2019archivio' : 'Archivia'}
              aria-label={archiviato ? 'Rimuovi dall\u2019archivio' : 'Archivia'}>
              {archiviato ? <ArchiveRestore size={20} /> : <Archive size={20} />}
            </button>
          )}
          <span className="ecard-arrow"><ChevronDown size={20} /></span>
        </span>
      </div>
      <div className="ecard-body">
        <div className="ecard-inner">
          {c.descrizioneStd && <p className="muted small" style={{ marginTop: '.6rem' }}>{c.descrizioneStd}</p>}
          {c.targa && <div className="small"><strong>Targa:</strong> {c.targa}</div>}
          {(c.marca || c.modello || c.colore) && <div className="small"><strong>Veicolo:</strong> {[c.marca, c.modello, c.colore].filter(Boolean).join(' ')}</div>}
          {c.indirizzo && <div className="muted small"><MapPin size={13} /> {c.indirizzo}</div>}
          {c.coordinate && <div className="small"><MapPin size={13} /> <a href={`https://maps.google.com/?q=${c.coordinate.lat},${c.coordinate.lng}`} target="_blank" rel="noreferrer">{c.coordinate.lat}, {c.coordinate.lng}</a></div>}
          {c.testo && <p className="testo">{c.testo}</p>}
          <Allegati items={c.allegati} />
          {c.stato === 'rifiutato' && c.motivoRifiuto && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
          {c.stato === 'chiuso' && c.chiusaNota && <p className="nota"><strong>Esito:</strong> {c.chiusaNota}</p>}

          <h3 style={{ marginTop: '1rem', fontSize: '.95rem' }}>Conversazione</h3>
          <Chat comId={c.id} mio="utente" puoScrivere={chatAperta}
            avvisoChiuso="La conversazione si apre quando il responsabile prende visione della segnalazione." />
        </div>
      </div>
    </article>
  );
}
