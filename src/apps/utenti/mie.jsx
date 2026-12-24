import { useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Allegati } from '@shared/ui.jsx';
import { StatoBadge, Consegna, ChevronDown, FileText, MapPin } from '@shared/icons.jsx';
import { dataBreve, perData, STATO, CONSEGNA } from '@shared/stati.js';

// Le segnalazioni dell'utente corrente.
export function useMie() {
  const { user } = useAuth();
  const q = useQuery(() => query(collection(db, 'comunicazioni'), where('uid', '==', user.uid)), [user.uid]);
  return { ...q, lista: [...q.docs].sort(perData) };
}

// Scheda espandibile/comprimibile: compressa mostra evento + breve descrizione;
// espansa mostra i dettagli. Toccando la freccia si apre/chiude.
export function MiaCard({ c, onOpen }) {
  const [open, setOpen] = useState(false);
  return (
    <article className={`ecard ${open ? 'open' : ''}`}>
      <div className="ecard-head" role="button" tabIndex={0}
        onClick={() => setOpen((v) => !v)} onKeyDown={(e) => (e.key === 'Enter' ? setOpen((v) => !v) : null)}>
        <span className="ecard-ico"><FileText size={22} /></span>
        <span className="ecard-tt">
          <span className="t">{c.evento || 'Segnalazione'}</span>
          <span className="s">{c.testo}</span>
        </span>
        <span className="ecard-arrow"><ChevronDown size={20} /></span>
      </div>
      <div className="ecard-body">
        <div className="ecard-inner">
          {c.descrizioneStd && <p className="muted small" style={{ marginTop: '.6rem' }}>{c.descrizioneStd}</p>}
          {c.targa && <div className="small"><strong>Targa:</strong> {c.targa}</div>}
          {c.indirizzo && <div className="muted small"><MapPin size={13} /> {c.indirizzo}</div>}
          {c.coordinate && <div className="small"><MapPin size={13} /> <a href={`https://maps.google.com/?q=${c.coordinate.lat},${c.coordinate.lng}`} target="_blank" rel="noreferrer">{c.coordinate.lat}, {c.coordinate.lng}</a></div>}
          {c.testo && <p className="testo">{c.testo}</p>}
          <Allegati items={c.allegati} />
          <div className="tiles">
            <div className="tile"><div className="k">Stato</div><div className="v" style={{ fontSize: '.95rem' }}>{STATO[c.stato] || '—'}</div></div>
            <div className="tile"><div className="k">Consegna</div><div className="v" style={{ fontSize: '.95rem' }}>{CONSEGNA[c.consegna] || '—'}</div></div>
          </div>
          {c.stato === 'rifiutato' && c.motivoRifiuto && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
          <div className="row" style={{ marginTop: '.75rem', justifyContent: 'space-between' }}>
            <span className="muted small">{dataBreve(c.createdAt)}</span>
            <button className="btn small" onClick={() => onOpen(c.id)}>Apri e rispondi</button>
          </div>
        </div>
      </div>
    </article>
  );
}
