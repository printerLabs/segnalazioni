import { useState } from 'react';
import { callFn } from '@shared/firebase.js';
import { GeoSelects } from '@shared/Geo.jsx';
import { Field, errore, toast } from '@shared/ui.jsx';
import { GEO_VUOTO } from '@shared/stati.js';

// Richiesta di registrazione (pubblica, senza login). Va al responsabile della zona.
export function RichiestaForm() {
  const [f, setF] = useState({ nome: '', cognome: '', eta: '', telefono: '' });
  const [geo, setGeo] = useState(GEO_VUOTO);
  const [busy, setBusy] = useState(false);
  const [inviata, setInviata] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await callFn('richiediRegistrazione', {
        profilo: {
          nome: f.nome.trim(),
          cognome: f.cognome.trim(),
          eta: f.eta === '' ? null : Number(f.eta),
          telefono: f.telefono.trim(),
          ...geo,
        },
      });
      setInviata(true);
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  if (inviata) {
    return (
      <div className="auth card">
        <h2>Richiesta inviata</h2>
        <p>La tua richiesta è stata inviata al responsabile della zona.</p>
        <p className="muted small">Quando sarà approvata riceverai un SMS con il link per accedere.</p>
      </div>
    );
  }

  return (
    <form className="auth card" onSubmit={submit}>
      <h2>Richiesta di registrazione</h2>
      <div className="grid2">
        <Field label="Nome"><input required value={f.nome} onChange={set('nome')} /></Field>
        <Field label="Cognome"><input required value={f.cognome} onChange={set('cognome')} /></Field>
        <Field label="Età"><input type="number" min="1" max="120" required value={f.eta} onChange={set('eta')} /></Field>
        <Field label="Telefono cellulare"><input type="tel" required placeholder="es. 347 1234567" value={f.telefono} onChange={set('telefono')} /></Field>
      </div>
      <GeoSelects value={geo} onChange={setGeo} required />
      <button className="btn" disabled={busy}>{busy ? 'Invio…' : 'Richiedi registrazione'}</button>
    </form>
  );
}
