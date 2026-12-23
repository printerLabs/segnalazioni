import { useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { callFn, db } from '@shared/firebase.js';
import { useQuery } from '@shared/hooks.js';
import { Field, Stato, Tabs, errore, toast } from '@shared/ui.jsx';
import { dataIt, luogo, perData } from '@shared/stati.js';

const TABS = { in_attesa: 'Da valutare', storico: 'Storico' };
const ESITO = { approvata: 'Approvata', rifiutata: 'Rifiutata' };

function Richiesta({ r }) {
  const [rifiuto, setRifiuto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [busy, setBusy] = useState(false);

  const accetta = async () => {
    setBusy(true);
    try {
      const { link, telefono, nome } = await callFn('approvaRegistrazione', { id: r.id });
      const testo = `Ciao ${nome}, la tua registrazione è stata approvata. Accedi qui: ${link}`;
      // Apre l'app Messaggi del responsabile con numero e testo già pronti: basta premere invia.
      window.location.href = `sms:${telefono}?body=${encodeURIComponent(testo)}`;
      toast('Utenza creata. Invia l\u2019SMS dal tuo telefono.');
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  const rifiuta = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await callFn('rifiutaRegistrazione', { id: r.id, motivo: motivo.trim() });
      toast('Richiesta rifiutata.');
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <article className="card">
      <header className="card-head">
        <strong>{r.nome} {r.cognome}{r.eta ? `, ${r.eta} anni` : ''}</strong>
        <time>{dataIt(r.createdAt)}</time>
      </header>
      <p className="small"><a href={`tel:${r.telefono}`}>{r.telefono}</a>{luogo(r) ? ` · ${luogo(r)}` : ''}</p>

      {r.stato === 'in_attesa' ? (
        rifiuto ? (
          <form onSubmit={rifiuta}>
            <Field label="Motivo del rifiuto"><input required maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Field>
            <div className="row">
              <button className="btn danger" disabled={busy}>Conferma rifiuto</button>
              <button type="button" className="btn ghost" onClick={() => setRifiuto(false)}>Annulla</button>
            </div>
          </form>
        ) : (
          <div className="row">
            <button className="btn" disabled={busy} onClick={accetta}>Accetta e invia SMS</button>
            <button className="btn danger" disabled={busy} onClick={() => setRifiuto(true)}>Rifiuta</button>
          </div>
        )
      ) : (
        <p className="nota">
          <strong>{ESITO[r.stato] || r.stato}</strong>
          {r.stato === 'rifiutata' && r.motivoRifiuto ? ` — ${r.motivoRifiuto}` : ''}
        </p>
      )}
    </article>
  );
}

export function Richieste({ zona }) {
  const [tab, setTab] = useState('in_attesa');
  const { docs, loading, error } = useQuery(() => query(collection(db, 'richieste'), where('zona', '==', zona)), [zona]);
  const lista = docs
    .filter((r) => (tab === 'in_attesa' ? r.stato === 'in_attesa' : r.stato !== 'in_attesa'))
    .sort(perData);
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna richiesta.</Stato>
      {lista.map((r) => <Richiesta key={r.id} r={r} />)}
    </>
  );
}
