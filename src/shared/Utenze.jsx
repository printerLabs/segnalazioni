import { useState } from 'react';
import { callFn } from './firebase.js';
import { GeoSelects } from './Geo.jsx';
import { Field, errore, toast } from './ui.jsx';
import { geoDi, luogo, RUOLI, giorniDaAccesso, probabileDisinstallazione } from './stati.js';

// Form di creazione/modifica utenza. Passa dalle Cloud Functions: solo l'Admin SDK puo' creare account altrui.
export function UtenzaForm({ utenza, ruoli, onClose }) {
  const nuovo = !utenza;
  const [f, setF] = useState({
    email: utenza?.email || '',
    password: '',
    role: utenza?.role || ruoli[0],
    nome: utenza?.nome || '',
    cognome: utenza?.cognome || '',
    eta: utenza?.eta ?? '',
    telefono: utenza?.telefono || '',
  });
  const [geo, setGeo] = useState(geoDi(utenza));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  // Utenti e responsabili sono legati a una zona.
  const geoObbligatorio = f.role === 'utente' || f.role === 'responsabile';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const profilo = { nome: f.nome.trim(), cognome: f.cognome.trim(), eta: f.eta === '' ? null : Number(f.eta), telefono: f.telefono.trim(), ...geo };
      if (nuovo) {
        await callFn('creaUtenza', { email: f.email.trim(), password: f.password, role: f.role, profilo });
      } else {
        await callFn('aggiornaUtenza', { uid: utenza.id, email: f.email.trim(), password: f.password || undefined, role: f.role, profilo });
      }
      toast(nuovo ? 'Utenza creata.' : 'Utenza aggiornata.');
      onClose();
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true">
      <form className="card" onSubmit={submit}>
        <h2>{nuovo ? 'Nuova utenza' : 'Modifica utenza'}</h2>
        <div className="grid2">
          <Field label="Email"><input type="email" required value={f.email} onChange={set('email')} /></Field>
          <Field label={nuovo ? 'Password' : 'Nuova password (vuoto = invariata)'}>
            <input type="text" required={nuovo} minLength={6} autoComplete="off" value={f.password} onChange={set('password')} />
          </Field>
          {ruoli.length > 1 && (
            <Field label="Ruolo">
              <select value={f.role} onChange={set('role')}>
                {ruoli.map((r) => <option key={r} value={r}>{RUOLI[r]}</option>)}
              </select>
            </Field>
          )}
          <Field label="Nome"><input required value={f.nome} onChange={set('nome')} /></Field>
          <Field label="Cognome"><input required value={f.cognome} onChange={set('cognome')} /></Field>
          <Field label="Età"><input type="number" min="1" max="120" value={f.eta} onChange={set('eta')} /></Field>
          <Field label="Telefono"><input type="tel" value={f.telefono} onChange={set('telefono')} /></Field>
        </div>
        <GeoSelects value={geo} onChange={setGeo} required={geoObbligatorio} />
        <div className="row">
          <button className="btn" disabled={busy}>Salva</button>
          <button type="button" className="btn ghost" onClick={onClose}>Annulla</button>
        </div>
      </form>
    </div>
  );
}

export function UtenzeTable({ utenze, azioni }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Nome</th><th>Email</th><th>Telefono</th><th>Ruolo</th><th>Zona</th><th /></tr></thead>
        <tbody>
          {utenze.map((u) => (
            <tr key={u.id} className={u.disabled ? 'off' : ''}>
              <td>
                {u.cognome} {u.nome}{u.eta ? ` (${u.eta})` : ''}
                {probabileDisinstallazione(u) && <span className="chip-inattivo" style={{ marginLeft: '.4rem' }} title="Nessuna notifica attiva e inattivo da oltre 30 giorni">probabile disinstallazione</span>}
                {(u.role || 'utente') === 'utente' && (
                  <div className="muted small">{giorniDaAccesso(u) != null ? `ultimo accesso ${giorniDaAccesso(u)}g fa` : 'nessun accesso registrato'}</div>
                )}
              </td>
              <td>{u.email}</td>
              <td>{u.telefono}</td>
              <td>{RUOLI[u.role] || u.role}{u.disabled ? ' · disabilitata' : ''}</td>
              <td>{luogo(u)}</td>
              <td className="row">{azioni?.(u)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
