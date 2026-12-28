import { useState } from 'react';
import { collection, deleteDoc, doc, orderBy, query } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useQuery } from '@shared/hooks.js';
import { Allegati, Stato, errore, toast } from '@shared/ui.jsx';
import { AutoreNome, IdRivela } from '@shared/Autore.jsx';
import { dataBreve } from '@shared/stati.js';
import { STAZIONE_NOME } from '@shared/branding.js';
import { Trash2, ChevronDown } from '@shared/icons.jsx';

// Ruolo del mittente di un messaggio in chat.
const NOMI_DA = { utente: 'Utente', zona: 'Responsabile', sipol: STAZIONE_NOME };

// Chat di una segnalazione (sola lettura, per l'admin).
function ChatAdmin({ comId }) {
  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'comunicazioni', comId, 'messaggi'), orderBy('createdAt')),
    [comId]
  );
  if (loading) return <p className="muted small">Carico chat…</p>;
  if (error) return <p className="muted small">Chat non disponibile.</p>;
  if (!docs.length) return <p className="muted small">Nessun messaggio in chat.</p>;
  return (
    <div className="chat-admin">
      {docs.map((m) => (
        <div key={m.id} className="chat-admin-riga">
          <div className="small muted">
            <strong>{NOMI_DA[m.da] || m.da || 'Sconosciuto'}</strong>
            {m.autoreUid ? <> · <IdRivela uid={m.autoreUid} /></> : null}
            {' · '}{dataBreve(m.createdAt)} · id: {m.id}
          </div>
          {m.testo && <div>{m.testo}</div>}
          <Allegati items={m.allegati} />
        </div>
      ))}
    </div>
  );
}

function MessaggioCard({ c }) {
  const [aperta, setAperta] = useState(false);
  const vecchio = !c.evento || !c.stato;
  const elimina = async () => {
    if (!window.confirm('Eliminare definitivamente questo messaggio dal database? L\u2019operazione non è reversibile.')) return;
    try { await deleteDoc(doc(db, 'comunicazioni', c.id)); toast('Messaggio eliminato.'); }
    catch (err) { errore(err); }
  };
  return (
    <article className="card collapse" style={vecchio ? { borderColor: '#c62828' } : null}>
      <button type="button" className="collapse-head" onClick={() => setAperta((a) => !a)} aria-expanded={aperta}>
        <span className="collapse-titolo">{c.evento || '(vecchio formato)'}</span>
        <ChevronDown size={18} className={`collapse-ico${aperta ? ' aperta' : ''}`} />
      </button>
      <div className="collapse-sub muted small">{dataBreve(c.createdAt)} · stato: {c.stato || '\u2014'}</div>
      {aperta && (
        <div className="collapse-body">
          <div className="small"><strong>Mittente:</strong> <IdRivela uid={c.uid} /></div>
          <div className="small"><strong>Destinatari:</strong> Zona {c.zonaNome || c.zona || '\u2014'} · Comune {c.comuneNome || c.comune || '\u2014'}</div>
          {c.responsabileUid && <div className="small">Responsabile: <AutoreNome uid={c.responsabileUid} staff /> <span className="muted">({c.responsabileUid})</span></div>}
          {c.stazioneUid && <div className="small">Stazione: <AutoreNome uid={c.stazioneUid} staff /> <span className="muted">({c.stazioneUid})</span></div>}
          <div className="small"><strong>ID messaggio:</strong> {c.id}</div>
          {c.indirizzo && <div className="small"><strong>Luogo:</strong> {c.indirizzo}</div>}
          {c.testo && <p className="testo" style={{ margin: '.35rem 0 0' }}>{c.testo}</p>}
          <div className="small" style={{ marginTop: '.5rem' }}><strong>Allegati</strong></div>
          <Allegati items={c.allegati} />
          <div className="small" style={{ marginTop: '.5rem' }}><strong>Chat</strong></div>
          <ChatAdmin comId={c.id} />
          <div style={{ marginTop: '.7rem' }}>
            <button className="btn small danger" onClick={elimina}><Trash2 size={14} /> Elimina dal database</button>
          </div>
        </div>
      )}
    </article>
  );
}

// Gestione messaggi: tutte le segnalazioni nel database, con dettaglio completo ed eliminazione.
export function GestioneMessaggi() {
  const { docs, loading, error } = useQuery(() => collection(db, 'comunicazioni'), []);
  const lista = [...docs].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  return (
    <>
      <p className="muted small">Tutti i messaggi nel database. Apri una card per mittente, destinatari, ID, allegati e chat. Le voci in rosso sono di vecchio formato.</p>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun messaggio.</Stato>
      {lista.map((c) => <MessaggioCard key={c.id} c={c} />)}
    </>
  );
}
