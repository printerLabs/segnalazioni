import { useEffect, useState } from 'react';
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { ShellStaff } from '@shared/ShellStaff.jsx';
import { Inbox, Users, Send, User } from '@shared/icons.jsx';
import { usePaginaStorica } from '@shared/nav.js';
import { ConfermaEsci } from '@shared/ConfermaEsci.jsx';
import { Account } from '@shared/Account.jsx';
import { useLista } from '@shared/Geo.jsx';
import { GestioneUtenti } from './Utenti.jsx';
import { Broadcast } from '@shared/Broadcast.jsx';
import { StaffCom } from '@shared/StaffCom.jsx';
import { Field, Stato, Tabs, errore } from '@shared/ui.jsx';
import { attivaPush } from '@shared/push.js';
import { luogo, perData } from '@shared/stati.js';

const MENU = [
  { key: 'messaggi', label: 'Messaggi', Ico: Inbox },
  { key: 'utenti', label: 'Utenti', Ico: Users },
  { key: 'comunica', label: 'Comunica', Ico: Send },
  { key: 'account', label: 'Account', Ico: User },
];
const FILTRI = {
  da_valutare: 'Da valutare', in_lavorazione: 'In lavorazione', trasmesse: 'Trasmesse',
  rifiutate: 'Rifiutate', chiuse: 'Chiuse', tutte: 'Tutte',
};

const combacia = (c, filtro) => ({
  da_valutare: c.stato === 'in_attesa',
  in_lavorazione: c.stato === 'in_lavorazione' && !c.trasmessaSipol,
  trasmesse: c.trasmessaSipol && c.stato !== 'chiuso',
  rifiutate: c.stato === 'rifiutato',
  chiuse: c.stato === 'chiuso',
  tutte: true,
}[filtro]);

function Messaggio({ c, priorita }) {
  const { user } = useAuth();
  const [rifiuto, setRifiuto] = useState(false);
  const [accetto, setAccetto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [prioId, setPrioId] = useState('');

  const salva = (data) =>
    updateDoc(doc(db, 'comunicazioni', c.id), { ...data, updatedAt: serverTimestamp() }).catch(errore);

  const visualizza = () => { if (c.consegna !== 'visualizzato') salva({ consegna: 'visualizzato' }); };
  const accetta = (e) => {
    e.preventDefault();
    const p = priorita.find((x) => x.id === prioId);
    salva({ stato: 'in_lavorazione', accettataZona: serverTimestamp(), responsabileUid: user.uid, consegna: 'visualizzato', priorita: { codice: p.codice, livello: p.nome } });
    setAccetto(false);
  };
  const trasmetti = () => salva({ trasmessaSipol: true });
  const rifiuta = (e) => { e.preventDefault(); salva({ stato: 'rifiutato', motivoRifiuto: motivo.trim(), responsabileUid: user.uid, consegna: 'visualizzato' }); setRifiuto(false); };

  const azioni = (
    <>
      {c.stato === 'in_attesa' && !rifiuto && !accetto && (
        <div className="row" style={{ marginTop: '.6rem' }}>
          <button className="btn" onClick={() => setAccetto(true)}>Accetta</button>
          <button className="btn danger" onClick={() => setRifiuto(true)}>Rifiuta</button>
        </div>
      )}
      {c.stato === 'in_attesa' && accetto && (
        <form style={{ marginTop: '.6rem' }} onSubmit={accetta}>
          <Field label="Priorità">
            <select required value={prioId} onChange={(e) => setPrioId(e.target.value)}>
              <option value="">— seleziona —</option>
              {priorita.map((p) => <option key={p.id} value={p.id}>{p.codice} · {p.nome} — {p.testo}</option>)}
            </select>
          </Field>
          <div className="row">
            <button className="btn">Conferma accettazione</button>
            <button type="button" className="btn ghost" onClick={() => setAccetto(false)}>Annulla</button>
          </div>
        </form>
      )}
      {c.stato === 'in_attesa' && rifiuto && (
        <form style={{ marginTop: '.6rem' }} onSubmit={rifiuta}>
          <Field label="Motivo del rifiuto (visibile all'utente)">
            <input required maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Field>
          <div className="row">
            <button className="btn danger">Conferma rifiuto</button>
            <button type="button" className="btn ghost" onClick={() => setRifiuto(false)}>Annulla</button>
          </div>
        </form>
      )}
      {c.stato === 'in_lavorazione' && !c.trasmessaSipol && (
        <div className="row" style={{ marginTop: '.6rem' }}>
          <button className="btn" onClick={trasmetti}>Trasmetti alla stazione</button>
        </div>
      )}
    </>
  );

  return <StaffCom c={c} mio="zona" puoScrivere={c.consegna === 'visualizzato'} azioni={azioni} onVisualizza={visualizza} />;
}

function Messaggi({ zona }) {
  const [filtro, setFiltro] = useState('da_valutare');
  const { voci } = useLista('priorita', null);
  const priorita = [...voci].sort((a, b) => (a.ordine ?? 9) - (b.ordine ?? 9));
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('zona', '==', zona)), [zona]);

  // Consegna automatica: segna "recapitato" quando il responsabile riceve la segnalazione.
  useEffect(() => {
    for (const c of docs) if (c.consegna === 'inviato') updateDoc(doc(db, 'comunicazioni', c.id), { consegna: 'recapitato', updatedAt: serverTimestamp() }).catch(() => {});
  }, [docs]);

  const lista = docs.filter((c) => combacia(c, filtro)).sort(perData);
  return (
    <>
      <Tabs tabs={FILTRI} value={filtro} onChange={setFiltro} />
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna segnalazione.</Stato>
      {lista.map((c) => <Messaggio key={c.id} c={c} priorita={priorita} />)}
    </>
  );
}

function Pagine() {
  const { user, profile } = useAuth();
  const { page, vai, chiediEsci, resta, esci } = usePaginaStorica('messaggi');
  useEffect(() => { attivaPush(user.uid).catch(() => {}); }, [user.uid]);
  const zona = profile?.zona;
  return (
    <ShellStaff menu={MENU} page={page} onNavigate={vai} sub={zona ? `Zona: ${luogo(profile)}` : null}>
      {page !== 'account' && !zona && <p className="card">Nessuna zona assegnata: contatta la stazione operativa.</p>}
      {page === 'messaggi' && zona && <Messaggi zona={zona} />}
      {page === 'utenti' && zona && <GestioneUtenti zona={zona} />}
      {page === 'comunica' && zona && <Broadcast ambito="zona" />}
      {page === 'account' && <Account />}
      <ConfermaEsci aperto={chiediEsci} onSi={esci} onNo={resta} />
    </ShellStaff>
  );
}

export default function App() {
  return (
    <LoginGate roles={['responsabile']}>
      <Pagine />
    </LoginGate>
  );
}
