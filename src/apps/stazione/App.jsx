import { useEffect, useState } from 'react';
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { ShellStaff } from '@shared/ShellStaff.jsx';
import { AggiornaApp, AvvisoPermessi, InstallaBanner } from '@shared/permessi.jsx';
import { Inbox, Send, Users, User, Archive } from '@shared/icons.jsx';
import { usePaginaStorica } from '@shared/nav.js';
import { ConfermaEsci } from '@shared/ConfermaEsci.jsx';
import { Account } from '@shared/Account.jsx';
import { StaffCom } from '@shared/StaffCom.jsx';
import { Broadcast } from '@shared/Broadcast.jsx';
import { UtenzaForm, UtenzeTable } from '@shared/Utenze.jsx';
import { attivaPush } from '@shared/push.js';
import { Field, Stato, Tabs, errore } from '@shared/ui.jsx';
import { perData } from '@shared/stati.js';

const MENU = [
  { key: 'comunicazioni', label: 'Comunicazioni', Ico: Inbox },
  { key: 'comunica', label: 'Comunica', Ico: Send },
  { key: 'responsabili', label: 'Responsabili', Ico: Users },
  { key: 'archivio', label: 'Archivio', Ico: Archive },
  { key: 'account', label: 'Account', Ico: User },
];
const FILTRI = { tutte: 'Tutte', da_prendere: 'Da prendere', in_carico: 'In carico' };

const combacia = (c, filtro) => ({
  tutte: true,
  da_prendere: !c.presaSipol,
  in_carico: !!c.presaSipol,
}[filtro]);

function Comunicazione({ c }) {
  const { user } = useAuth();
  const [chiudi, setChiudi] = useState(false);
  const [nota, setNota] = useState('');

  const salva = (data) => updateDoc(doc(db, 'comunicazioni', c.id), { ...data, updatedAt: serverTimestamp() }).catch(errore);
  const prendi = () => salva({ presaSipol: serverTimestamp(), stazioneUid: user.uid });
  const chiusura = (e) => { e.preventDefault(); salva({ stato: 'chiuso', chiusaNota: nota.trim() }); setChiudi(false); };

  const azioni = (
    <>
      {!c.presaSipol && c.stato !== 'chiuso' && (
        <div className="row" style={{ marginTop: '.6rem' }}><button className="btn" onClick={prendi}>Prendi in carico</button></div>
      )}
      {c.presaSipol && c.stato !== 'chiuso' && !chiudi && (
        <div className="row" style={{ marginTop: '.6rem' }}><button className="btn" onClick={() => setChiudi(true)}>Chiudi intervento</button></div>
      )}
      {c.presaSipol && c.stato !== 'chiuso' && chiudi && (
        <form style={{ marginTop: '.6rem' }} onSubmit={chiusura}>
          <Field label="Descrizione della chiusura (inviata a tutto il comune)">
            <input required maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} />
          </Field>
          <div className="row">
            <button className="btn">Conferma chiusura</button>
            <button type="button" className="btn ghost" onClick={() => setChiudi(false)}>Annulla</button>
          </div>
        </form>
      )}
    </>
  );

  return <StaffCom c={c} mio="sipol" puoScrivere={!!c.presaSipol} azioni={azioni} espandibile />;
}

function Comunicazioni({ onApriPermessi }) {
  const [filtro, setFiltro] = useState('tutte');
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('trasmessaSipol', '==', true)), []);
  // Le chiuse non compaiono qui: stanno in Archivio.
  const lista = docs.filter((c) => c.stato !== 'chiuso' && combacia(c, filtro)).sort(perData);
  return (
    <>
      <InstallaBanner />
      <AggiornaApp />
      <AvvisoPermessi onApri={onApriPermessi} />
      <Tabs tabs={FILTRI} value={filtro} onChange={setFiltro} />
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna segnalazione.</Stato>
      {lista.map((c) => <Comunicazione key={c.id} c={c} />)}
    </>
  );
}

// Archivio: segnalazioni chiuse trasmesse (sola consultazione).
function Archivio() {
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('trasmessaSipol', '==', true)), []);
  const lista = docs.filter((c) => c.stato === 'chiuso').sort(perData);
  return (
    <>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna segnalazione chiusa.</Stato>
      {lista.map((c) => <StaffCom key={c.id} c={c} mio="sipol" puoScrivere espandibile />)}
    </>
  );
}

function Responsabili() {
  const [form, setForm] = useState(false);
  const { docs, loading, error } = useQuery(() => query(collection(db, 'users'), where('role', '==', 'responsabile')), []);
  return (
    <>
      <button className="btn" style={{ marginBottom: '1rem' }} onClick={() => setForm(true)}>+ Nuovo responsabile</button>
      <Stato loading={loading} error={error} vuoto={!docs.length}>Nessun responsabile.</Stato>
      {docs.length > 0 && <UtenzeTable utenze={docs} />}
      {form && <UtenzaForm ruoli={['responsabile']} onClose={() => setForm(false)} />}
    </>
  );
}

function Pagine() {
  const { user } = useAuth();
  const { page, vai, chiediEsci, resta, esci } = usePaginaStorica('comunicazioni');
  useEffect(() => { attivaPush(user.uid).catch(() => {}); }, [user.uid]);
  return (
    <ShellStaff menu={MENU} page={page} onNavigate={vai}>
      {page === 'comunicazioni' && <Comunicazioni onApriPermessi={() => vai('account')} />}
      {page === 'comunica' && <Broadcast ambito="comune" />}
      {page === 'responsabili' && <Responsabili />}
      {page === 'archivio' && <Archivio />}
      {page === 'account' && <Account />}
      <ConfermaEsci aperto={chiediEsci} onSi={esci} onNo={resta} />
    </ShellStaff>
  );
}

export default function App() {
  return (
    <LoginGate roles={['stazione']}>
      <Pagine />
    </LoginGate>
  );
}
