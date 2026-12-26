import { useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { callFn, db } from '@shared/firebase.js';
import { useQuery } from '@shared/hooks.js';
import { Field, Stato, errore, toast } from '@shared/ui.jsx';

function Registra() {
  const [f, setF] = useState({ telefono: '', nome: '', cognome: '', eta: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await callFn('registraUtente', { telefono: f.telefono.trim(), nome: f.nome.trim(), cognome: f.cognome.trim(), eta: f.eta === '' ? null : Number(f.eta) });
      toast('Utente registrato. Comunicagli di accedere con il suo numero.');
      setF({ telefono: '', nome: '', cognome: '', eta: '' });
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <form className="card" onSubmit={submit}>
      <h3 style={{ marginTop: 0 }}>Registra un utente</h3>
      <p className="muted small">Zona, provincia, comune e regione vengono presi dalla tua utenza.</p>
      <div className="grid2">
        <Field label="Nome"><input required value={f.nome} onChange={set('nome')} /></Field>
        <Field label="Cognome"><input required value={f.cognome} onChange={set('cognome')} /></Field>
        <Field label="Età"><input type="number" min="1" max="120" value={f.eta} onChange={set('eta')} /></Field>
        <Field label="Telefono cellulare"><input type="tel" required placeholder="es. 347 1234567" value={f.telefono} onChange={set('telefono')} /></Field>
      </div>
      <button className="btn" disabled={busy}>{busy ? 'Registro…' : 'Registra'}</button>
    </form>
  );
}

function Riga({ u }) {
  const [busy, setBusy] = useState(false);
  const azione = async (data, msg, conferma) => {
    if (conferma && !window.confirm(conferma)) return;
    setBusy(true);
    try {
      await callFn('aggiornaUtenteResp', { uid: u.id, ...data });
      toast(msg);
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };
  const cambiaNumero = () => {
    const telefono = window.prompt('Nuovo numero di cellulare', u.telefono || '')?.trim();
    if (telefono && telefono !== u.telefono) {
      azione({ telefono }, 'Numero aggiornato. L\u2019utente deve riaccedere dal nuovo telefono.');
    }
  };

  return (
    <tr>
      <td>{u.cognome} {u.nome}</td>
      <td>{u.telefono}</td>
      <td>{u.deviceId ? 'Collegato' : 'Libero'}</td>
      <td className="row">
        <button className="btn small ghost" disabled={busy} onClick={cambiaNumero}>Cambia numero</button>
        <button className="btn small ghost" disabled={busy || !u.deviceId}
          onClick={() => azione({ sblocca: true }, 'Dispositivo sbloccato. L\u2019utente può accedere da un nuovo telefono.', 'Sbloccare il dispositivo di questo utente?')}>
          Sblocca dispositivo
        </button>
        <button className="btn small danger" disabled={busy}
          onClick={() => azione({ disconnetti: true }, 'Utente disconnesso.', 'Disconnettere questo utente?')}>
          Disconnetti
        </button>
      </td>
    </tr>
  );
}

export function GestioneUtenti({ zona }) {
  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'users'), where('zona', '==', zona), where('role', '==', 'utente')),
    [zona]
  );
  const lista = [...docs].sort((a, b) => `${a.cognome}${a.nome}`.localeCompare(`${b.cognome}${b.nome}`, 'it'));
  return (
    <>
      <Registra />
      <h3>Utenti della zona</h3>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun utente in questa zona.</Stato>
      {lista.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>Telefono</th><th>Dispositivo</th><th /></tr></thead>
            <tbody>{lista.map((u) => <Riga key={u.id} u={u} />)}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
