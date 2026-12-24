import { useState } from 'react';
import { Allegati } from './ui.jsx';
import { Autore } from './Autore.jsx';
import { Chat } from './Chat.jsx';
import { StatoBadge, Consegna, MapPin } from './icons.jsx';
import { dataBreve } from './stati.js';

// Scheda di una segnalazione lato staff (responsabile / stazione): dati completi, azioni e chat.
export function StaffCom({ c, mio, puoScrivere, azioni, onVisualizza }) {
  const [chat, setChat] = useState(false);
  const apriChat = () => { setChat((v) => !v); if (!chat) onVisualizza?.(); };
  return (
    <article className="card">
      <header className="card-head">
        <time>{dataBreve(c.createdAt)}</time>
        <span className="row" style={{ gap: '.4rem' }}><Consegna consegna={c.consegna} /><StatoBadge stato={c.stato} /></span>
      </header>
      <strong>{c.titolo}</strong>
      {c.motivoNome && <div className="muted small">{c.motivoNome}</div>}
      {c.indirizzo && <div className="muted small"><MapPin size={13} /> {c.indirizzo}</div>}
      <Autore uid={c.uid} />
      <p className="testo">{c.testo}</p>
      <Allegati items={c.allegati} />
      {c.stato === 'rifiutato' && c.motivoRifiuto && <p className="nota"><strong>Motivo del rifiuto:</strong> {c.motivoRifiuto}</p>}
      {c.stato === 'chiuso' && c.chiusaNota && <p className="nota"><strong>Chiusura:</strong> {c.chiusaNota}</p>}
      {azioni}
      <div style={{ marginTop: '.6rem' }}>
        <button className="link" onClick={apriChat}>{chat ? 'Nascondi conversazione' : 'Conversazione'}</button>
        {chat && (
          <Chat comId={c.id} mio={mio} puoScrivere={puoScrivere}
            avvisoChiuso={mio === 'zona' ? "Accetta la segnalazione per scrivere all'utente." : "Prendi in carico per scrivere all'utente."} />
        )}
      </div>
    </article>
  );
}
