import { useState } from 'react';
import { collection, deleteDoc, doc } from 'firebase/firestore';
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
import { Users, List, Calendar, TriangleAlert, Phone, User, Trash2, MessageSquare, MapPin, Send } from '@shared/icons.jsx';
import { GeoSelects } from '@shared/Geo.jsx';
import { RUOLI, dataBreve, geoDi } from '@shared/stati.js';
import { Liste } from './Liste.jsx';
import { Eventi } from './Eventi.jsx';
import { Priorita } from './Priorita.jsx';
import { Motivazioni } from './Motivazioni.jsx';
import { Viabilita } from './Viabilita.jsx';
import { NumeriUtili } from './NumeriUtili.jsx';
import { TestoInviti } from './TestoInviti.jsx';

const MENU = [
  { key: 'utenze', label: 'Utenze', Ico: Users },
  { key: 'liste', label: 'Liste', Ico: List },
  { key: 'eventi', label: 'Eventi', Ico: Calendar },
  { key: 'priorita', label: 'Priorità', Ico: TriangleAlert },
  { key: 'motivazioni', label: 'Motivazioni', Ico: MessageSquare },
  { key: 'viabilita', label: 'Tipo via', Ico: MapPin },
  { key: 'numeri', label: 'Numeri', Ico: Phone },
  { key: 'inviti', label: 'Inviti', Ico: Send },
  { key: 'pulizia', label: 'Pulizia', Ico: Trash2 },
  { key: 'account', label: 'Account', Ico: User },
];
const TUTTI_RUOLI = Object.keys(RUOLI);

function Utenze() {
  const { user } = useAuth();
  const [ruolo, setRuolo] = useState('utente');
  const [cerca, setCerca] = useState('');
  const [geoF, setGeoF] = useState(geoDi());
  const [form, setForm] = useState(null); // null | 'nuovo' | utenza
  const { docs, loading, error } = useQuery(() => collection(db, 'users'), []);

  const q = cerca.trim().toLowerCase();
  const geoOk = (u) =>
    (!geoF.regione || u.regione === geoF.regione)
    && (!geoF.provincia || u.provincia === geoF.provincia)
    && (!geoF.comune || u.comune === geoF.comune)
    && (!geoF.zona || u.zona === geoF.zona);
  const lista = docs
    .filter((u) => (u.role || 'utente') === ruolo)
    .filter(geoOk)
    .filter((u) => !q || `${u.nome} ${u.cognome} ${u.email} ${u.telefono}`.toLowerCase().includes(q))
    .sort((a, b) => `${a.cognome}${a.nome}`.localeCompare(`${b.cognome}${b.nome}`, 'it'));
  const filtriAttivi = geoF.regione || geoF.provincia || geoF.comune || geoF.zona;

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
      <fieldset className="gruppo" style={{ marginBottom: '1rem' }}>
        <div className="gruppo-tit" style={{ marginBottom: '.4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Filtra per zona (vuoto = tutto)</span>
          {filtriAttivi && <button type="button" className="btn small ghost" onClick={() => setGeoF(geoDi())}>Azzera</button>}
        </div>
        <GeoSelects value={geoF} onChange={setGeoF} />
      </fieldset>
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

// Pulizia: elenco di tutte le segnalazioni, con eliminazione definitiva.
// Le voci di vecchio formato (senza evento o stato) sono evidenziate.
function Pulizia() {
  const { docs, loading, error } = useQuery(() => collection(db, 'comunicazioni'), []);
  const lista = [...docs].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const vecchio = (c) => !c.evento || !c.stato;
  const elimina = async (c) => {
    if (!window.confirm('Eliminare definitivamente questa segnalazione? L\u2019operazione non \u00e8 reversibile.')) return;
    try { await deleteDoc(doc(db, 'comunicazioni', c.id)); toast('Segnalazione eliminata.'); }
    catch (err) { errore(err); }
  };
  return (
    <>
      <p className="muted small">Tutte le segnalazioni nel database. Le voci evidenziate sono di vecchio formato.</p>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna segnalazione.</Stato>
      {lista.map((c) => (
        <article key={c.id} className="card" style={vecchio(c) ? { borderColor: '#c62828' } : null}>
          <strong>{c.evento || '(vecchio formato)'}</strong>
          <div className="muted small">{dataBreve(c.createdAt)} · stato: {c.stato || '\u2014'} · zona: {c.zona || '\u2014'}</div>
          {c.testo && <div className="muted small">{c.testo}</div>}
          <div className="small">id: {c.id}</div>
          <div style={{ marginTop: '.5rem' }}>
            <button className="btn small danger" onClick={() => elimina(c)}>Elimina</button>
          </div>
        </article>
      ))}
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
      {page === 'motivazioni' && <Motivazioni />}
      {page === 'viabilita' && <Viabilita />}
      {page === 'numeri' && <NumeriUtili />}
      {page === 'inviti' && <TestoInviti />}
      {page === 'pulizia' && <Pulizia />}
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
