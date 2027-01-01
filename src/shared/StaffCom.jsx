import { useEffect, useRef, useState } from 'react';
import { callFn } from './firebase.js';
import { Allegati } from './ui.jsx';
import { Autore, AutoreNome } from './Autore.jsx';
import { Chat } from './Chat.jsx';
import { StatoBadge, Consegna, MapPin, FileText, ChevronDown } from './icons.jsx';
import { dataBreve, CLASSE_STATO } from './stati.js';

const ms = (t) => t?.toMillis?.() ?? 0;

// Non letto per lo staff: l'ultimo messaggio è di un altro ruolo e arrivato dopo l'ultima apertura.
// Fallback per i task esistenti senza i nuovi campi: vale il report iniziale dell'utente.
export function staffNonLetto(c, mio) {
  const key = mio === 'zona' ? 'vistoZona' : mio === 'sipol' ? 'vistoSipol' : null;
  if (!key) return false;
  const da = c.ultimoMsgDa || 'utente';
  const at = c.ultimoMsgAt || c.createdAt;
  return da !== mio && ms(at) > ms(c[key]);
}

function Prio({ p }) {
  if (!p) return null;
  return <span className={`prio prio-${p.codice}`}>{p.codice} · {p.livello}</span>;
}

function Dettagli({ c }) {
  return (
    <>
      {c.descrizioneStd && <p className="muted small" style={{ margin: '.2rem 0' }}>{c.descrizioneStd}</p>}
      {c.targa && <div className="small"><strong>Targa:</strong> {c.targa}</div>}
      {(c.marca || c.modello || c.colore) && <div className="small"><strong>Veicolo:</strong> {[c.marca, c.modello, c.colore].filter(Boolean).join(' ')}</div>}
      {c.indirizzo && <div className="muted small"><MapPin size={13} /> {c.indirizzo}</div>}
      {c.coordinate && <div className="small"><MapPin size={13} /> <a href={`https://maps.google.com/?q=${c.coordinate.lat},${c.coordinate.lng}`} target="_blank" rel="noreferrer">{c.coordinate.lat}, {c.coordinate.lng}</a></div>}
      <Autore uid={c.uid} />
      <p className="testo">{c.testo}</p>
      <Allegati items={c.allegati} />
      {c.stato === 'rifiutato' && c.motivoRifiuto && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
      {c.stato === 'chiuso' && c.chiusaNota && <p className="nota"><strong>Chiusura:</strong> {c.chiusaNota}</p>}
    </>
  );
}

// Scheda di una segnalazione lato staff. Con `espandibile` usa il layout a card
// apri/chiudi dell'app utente; altrimenti il layout classico.
export function StaffCom({ c, mio, puoScrivere, azioni, onVisualizza, espandibile, apertaIniziale, evidenzia, anchorId }) {
  const [open, setOpen] = useState(!!apertaIniziale);
  const [chat, setChat] = useState(false);
  const ref = useRef(null);

  // Indicatore "non letto" per lo staff; all'apertura MANUALE segna "visto" e il pallino sparisce.
  const haNonLetti = staffNonLetto(c, mio);
  const segnaVisto = () => { if (mio === 'zona' || mio === 'sipol') callFn('segnaVisto', { comId: c.id }).catch(() => {}); };

  // Da mappa (apertaIniziale): apri, scorri e segna visto.
  // Da notifica (evidenzia): solo scorri; il task resta chiuso e la notifica resta finché non lo apri a mano.
  useEffect(() => {
    if ((apertaIniziale || evidenzia) && ref.current) ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (apertaIniziale) segnaVisto();
  }, [apertaIniziale, evidenzia]); // eslint-disable-line react-hooks/exhaustive-deps
  const avvisoChiuso = mio === 'zona'
    ? 'Apri la segnalazione (presa visione) per scrivere all\u2019utente.'
    : 'Prendi in carico per scrivere all\u2019utente.';

  if (espandibile) {
    const toggle = () => { const n = !open; setOpen(n); if (n) { onVisualizza?.(); segnaVisto(); } };
    return (
      <article ref={ref} id={anchorId} className={`ecard ${open ? 'open' : ''} ${evidenzia && !open ? 'evidenzia' : ''} ${CLASSE_STATO[c.stato] || ''}`}>
        <div className="ecard-head" role="button" tabIndex={0}
          onClick={toggle} onKeyDown={(e) => (e.key === 'Enter' ? toggle() : null)}>
          <span className="ecard-ico"><FileText size={22} /></span>
          <span className="ecard-tt">
            <span className="au"><AutoreNome uid={c.uid} staff /></span>
            <span className="d">{dataBreve(c.createdAt)} · id: {c.numero ?? '…'}</span>
            <span className="t">{c.evento}</span>
            <span className="s">{c.testo}</span>
            <span className="ecard-badges una-riga">
              <Consegna consegna={c.consegna} />
              <StatoBadge c={c} />
              <Prio p={c.priorita} />
            </span>
          </span>
          {haNonLetti && !open && <span className="pallino rosso" title="Messaggi non letti" aria-label="Messaggi non letti" />}
          <span className="ecard-arrow"><ChevronDown size={20} /></span>
        </div>
        <div className="ecard-body">
          <div className="ecard-inner">
            <Dettagli c={c} />
            {azioni}
            <h3 style={{ marginTop: '1rem', fontSize: '.95rem' }}>Conversazione</h3>
            <Chat comId={c.id} mio={mio} puoScrivere={puoScrivere} avvisoChiuso={avvisoChiuso} />
          </div>
        </div>
      </article>
    );
  }

  const apriChat = () => { setChat((v) => !v); if (!chat) { onVisualizza?.(); segnaVisto(); } };
  return (
    <article ref={ref} id={anchorId} className={`card ${evidenzia && !chat ? 'evidenzia' : ''} ${CLASSE_STATO[c.stato] || ''}`}>
      <div className="autore small"><strong><AutoreNome uid={c.uid} staff /></strong></div>
      <header className="card-head">
        <time>{dataBreve(c.createdAt)} · id: {c.numero ?? '…'}</time>
        <span className="row" style={{ gap: '.4rem' }}>
          {haNonLetti && !chat && <span className="pallino rosso" title="Messaggi non letti" aria-label="Messaggi non letti" />}
          <Prio p={c.priorita} />
          <Consegna consegna={c.consegna} />
          <StatoBadge c={c} />
        </span>
      </header>
      <strong>{c.evento}</strong>
      <Dettagli c={c} />
      {azioni}
      <div style={{ marginTop: '.6rem' }}>
        <button className="link" onClick={apriChat}>{chat ? 'Nascondi conversazione' : 'Conversazione'}</button>
        {chat && <Chat comId={c.id} mio={mio} puoScrivere={puoScrivere} avvisoChiuso={avvisoChiuso} />}
      </div>
    </article>
  );
}
