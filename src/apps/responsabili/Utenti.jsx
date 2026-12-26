import { useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { callFn, db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { APP_NOME, APP_USER_URL } from '@shared/branding.js';
import { Field, Stato, errore, toast } from '@shared/ui.jsx';

// Numero in formato internazionale senza '+' per wa.me.
function numeroWa(tel) {
  let s = String(tel || '').replace(/[\s.\-()]/g, '');
  if (s.startsWith('00')) s = s.slice(2);
  else if (s.startsWith('+')) s = s.slice(1);
  else s = `39${s}`;
  return s;
}

// Testo invito con link app e invito ad accedere col proprio numero.
function testoInvito(nome, coordinatore) {
  return `Ciao ${String(nome || '').trim()}, sono ${coordinatore || 'il coordinatore'} della tua zona. `
    + `Ti invito a salvare l'app ${APP_NOME} sul telefono e ad accedere con il tuo numero di cellulare. `
    + `Apri qui: ${APP_USER_URL}`;
}
function invia(via, telefono, nome, coordinatore) {
  if (!telefono) return toast('Numero di telefono mancante.');
  const testo = encodeURIComponent(testoInvito(nome, coordinatore));
  if (via === 'wa') window.open(`https://wa.me/${numeroWa(telefono)}?text=${testo}`, '_blank');
  else window.location.href = `sms:${String(telefono).trim()}?&body=${testo}`;
}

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

function Riga({ u, coordinatore }) {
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
        <button className="btn small ghost" onClick={() => invia('wa', u.telefono, u.nome, coordinatore)}>WhatsApp</button>
        <button className="btn small ghost" onClick={() => invia('sms', u.telefono, u.nome, coordinatore)}>SMS</button>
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
  const { profile } = useAuth();
  const [q, setQ] = useState('');
  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'users'), where('zona', '==', zona), where('role', '==', 'utente')),
    [zona]
  );
  const coordinatore = `${profile?.nome || ''} ${profile?.cognome || ''}`.trim();
  const tutti = [...docs].sort((a, b) => `${a.cognome}${a.nome}`.localeCompare(`${b.cognome}${b.nome}`, 'it'));
  const t = q.trim().toLowerCase();
  const lista = t
    ? tutti.filter((u) => `${u.nome || ''} ${u.cognome || ''} ${u.telefono || ''}`.toLowerCase().includes(t))
    : tutti;
  return (
    <>
      <Registra />
      <h3>Utenti della zona</h3>
      <Field label="Cerca per nome, cognome o telefono">
        <input type="search" placeholder="Es. Rossi, Mario, 347…" value={q} onChange={(e) => setQ(e.target.value)} />
      </Field>
      <Stato loading={loading} error={error} vuoto={!tutti.length}>Nessun utente in questa zona.</Stato>
      {tutti.length > 0 && (lista.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>Telefono</th><th>Dispositivo</th><th /></tr></thead>
            <tbody>{lista.map((u) => <Riga key={u.id} u={u} coordinatore={coordinatore} />)}</tbody>
          </table>
        </div>
      ) : <p className="muted small">Nessun utente trovato per «{q}».</p>)}
    </>
  );
}
