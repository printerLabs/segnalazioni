import { useState } from 'react';
import { collection } from 'firebase/firestore';
import { callFn, db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { ShellStaff } from '@shared/ShellStaff.jsx';
import { usePaginaStorica } from '@shared/nav.js';
import { ConfermaEsci } from '@shared/ConfermaEsci.jsx';
import { Account } from '@shared/Account.jsx';
import { UtenzaForm, UtenzeTable } from '@shared/Utenze.jsx';
import { Stato, Tabs, errore, toast } from '@shared/ui.jsx';
import { Users, List, Calendar, TriangleAlert, Phone, User } from '@shared/icons.jsx';
import { RUOLI } from '@shared/stati.js';
import { Liste } from './Liste.jsx';
import { Eventi } from './Eventi.jsx';
import { Priorita } from './Priorita.jsx';
import { NumeriUtili } from './NumeriUtili.jsx';

const MENU = [
  { key: 'utenze', label: 'Utenze', Ico: Users },
  { key: 'liste', label: 'Liste', Ico: List },
  { key: 'eventi', label: 'Eventi', Ico: Calendar },
  { key: 'priorita', label: 'Priorità', Ico: TriangleAlert },
  { key: 'numeri', label: 'Numeri', Ico: Phone },
  { key: 'account', label: 'Account', Ico: User },
];
const TUTTI_RUOLI = Object.keys(RUOLI);

function Utenze() {
  const { user } = useAuth();
  const [ruolo, setRuolo] = useState('utente');
  const [cerca, setCerca] = useState('');
  const [form, setForm] = useState(null); // null | 'nuovo' | utenza
  const { docs, loading, error } = useQuery(() => collection(db, 'users'), []);

  const q = cerca.trim().toLowerCase();
  const lista = docs
    .filter((u) => (u.role || 'utente') === ruolo)
    .filter((u) => !q || `${u.nome} ${u.cognome} ${u.email} ${u.telefono}`.toLowerCase().includes(q))
    .sort((a, b) => `${a.cognome}${a.nome}`.localeCompare(`${b.cognome}${b.nome}`, 'it'));

  const esegui = async (fn, data, msg) => {
    try {
      await callFn(fn, data);
      toast(msg);
    } catch (err) {
      errore(err);
    }
  };
  const elimina = (u) => {
    if (window.confirm(`Eliminare definitivamente l'utenza ${u.email}?`)) esegui('eliminaUtenza', { uid: u.id }, 'Utenza eliminata.');
  };

  return (
    <>
      <Tabs tabs={RUOLI} value={ruolo} onChange={setRuolo} />
      <div className="row" style={{ marginBottom: '1rem' }}>
        <button className="btn" onClick={() => setForm('nuovo')}>+ Nuova utenza</button>
        <input style={{ flex: 1, minWidth: 160 }} type="search" placeholder="Cerca…" aria-label="Cerca utenza" value={cerca} onChange={(e) => setCerca(e.target.value)} />
      </div>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna utenza.</Stato>
      {lista.length > 0 && (
        <UtenzeTable
          utenze={lista}
          azioni={(u) => (
            <>
              <button className="btn small ghost" onClick={() => setForm(u)}>Modifica</button>
              {u.id !== user.uid && (
                <>
                  <button className="btn small ghost" onClick={() => esegui('aggiornaUtenza', { uid: u.id, disabled: !u.disabled }, u.disabled ? 'Utenza riattivata.' : 'Utenza disabilitata.')}>
                    {u.disabled ? 'Riattiva' : 'Disabilita'}
                  </button>
                  <button className="btn small danger" onClick={() => elimina(u)}>Elimina</button>
                </>
              )}
            </>
          )}
        />
      )}
      {form && (
        <UtenzaForm
          key={form === 'nuovo' ? 'nuovo' : form.id}
          utenza={form === 'nuovo' ? null : form}
          ruoli={form === 'nuovo' ? [ruolo, ...TUTTI_RUOLI.filter((r) => r !== ruolo)] : TUTTI_RUOLI}
          onClose={() => setForm(null)}
        />
      )}
    </>
  );
}

function Pagine() {
  const { page, vai, chiediEsci, resta, esci } = usePaginaStorica('utenze');
  return (
    <ShellStaff menu={MENU} page={page} onNavigate={vai}>
      {page === 'utenze' && <Utenze />}
      {page === 'liste' && <Liste />}
      {page === 'eventi' && <Eventi />}
      {page === 'priorita' && <Priorita />}
      {page === 'numeri' && <NumeriUtili />}
      {page === 'account' && <Account />}
      <ConfermaEsci aperto={chiediEsci} onSi={esci} onNo={resta} />
    </ShellStaff>
  );
}

export default function App() {
  return (
    <LoginGate roles={['admin']}>
      <Pagine />
    </LoginGate>
  );
}
