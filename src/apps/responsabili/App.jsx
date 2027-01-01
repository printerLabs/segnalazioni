import { useEffect, useState } from 'react';
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { ShellStaff } from '@shared/ShellStaff.jsx';
import { AggiornaApp, AvvisoPermessi, InstallaBanner } from '@shared/permessi.jsx';
import { House, Users, Send, User, Archive } from '@shared/icons.jsx';
import { usePaginaStorica } from '@shared/nav.js';
import { ConfermaEsci } from '@shared/ConfermaEsci.jsx';
import { Account } from '@shared/Account.jsx';
import { useLista } from '@shared/Geo.jsx';
import { GestioneUtenti } from './Utenti.jsx';
import { Broadcast } from '@shared/Broadcast.jsx';
import { StaffCom, staffNonLetto } from '@shared/StaffCom.jsx';
import { Field, Stato, Tabs, errore } from '@shared/ui.jsx';
import { attivaPush } from '@shared/push.js';
import { area, perData } from '@shared/stati.js';

const MENU = [
  { key: 'messaggi', label: 'Home', Ico: House },
  { key: 'utenti', label: 'Utenti', Ico: Users },
  { key: 'comunica', label: 'Comunica', Ico: Send },
  { key: 'archivio', label: 'Archivio', Ico: Archive },
  { key: 'account', label: 'Account', Ico: User },
];
const FILTRI = {
  tutte: 'Tutte', da_valutare: 'Da valutare', accettate: 'Accettate', rifiutate: 'Rifiutate',
};

const combacia = (c, filtro) => ({
  tutte: true,
  da_valutare: c.stato === 'in_attesa',
  accettate: !!c.accettataZona && c.stato !== 'chiuso' && c.stato !== 'rifiutato',
  rifiutate: c.stato === 'rifiutato',
}[filtro]);

function Messaggio({ c, priorita, motivazioni, apertaIniziale }) {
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
    salva({ stato: 'in_lavorazione', accettataZona: serverTimestamp(), trasmessaSipol: true, responsabileUid: user.uid, consegna: 'visualizzato', priorita: { codice: p.codice, livello: p.nome } });
    setAccetto(false);
  };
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
            <button className="btn">Invia segnalazione</button>
            <button type="button" className="btn ghost" onClick={() => setAccetto(false)}>Annulla</button>
          </div>
        </form>
      )}
      {c.stato === 'in_attesa' && rifiuto && (
        <form style={{ marginTop: '.6rem' }} onSubmit={rifiuta}>
          <Field label="Motivo del rifiuto (visibile all'utente)">
            <select required value={motivo} onChange={(e) => setMotivo(e.target.value)}>
              <option value="">— seleziona —</option>
              {motivazioni.map((m) => <option key={m.id} value={m.nome}>{m.nome}</option>)}
            </select>
          </Field>
          <div className="row">
            <button className="btn danger">Conferma rifiuto</button>
            <button type="button" className="btn ghost" onClick={() => setRifiuto(false)}>Annulla</button>
          </div>
        </form>
      )}
    </>
  );

  return <StaffCom c={c} mio="zona" puoScrivere={c.consegna === 'visualizzato'} azioni={azioni} onVisualizza={visualizza} espandibile anchorId={`seg-${c.id}`} apertaIniziale={apertaIniziale} />;
}

function Messaggi({ zona, onApriPermessi, focusId }) {
  const [filtro, setFiltro] = useState('tutte');
  const { voci } = useLista('priorita', null);
  const priorita = [...voci].sort((a, b) => (a.ordine ?? 9) - (b.ordine ?? 9));
  const motivazioni = useLista('motivazione', null).voci;
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('zona', '==', zona)), [zona]);

  // Consegna automatica: segna "recapitato" quando il responsabile riceve la segnalazione.
  useEffect(() => {
    for (const c of docs) if (c.consegna === 'inviato') updateDoc(doc(db, 'comunicazioni', c.id), { consegna: 'recapitato', updatedAt: serverTimestamp() }).catch(() => {});
  }, [docs]);

  // Le chiuse non compaiono qui: stanno in Archivio.
  const lista = docs.filter((c) => c.stato !== 'chiuso' && combacia(c, filtro)).sort(perData);
  return (
    <>
      <InstallaBanner />
      <AggiornaApp />
      <AvvisoPermessi onApri={onApriPermessi} />
      <Tabs tabs={FILTRI} value={filtro} onChange={setFiltro} />
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna segnalazione.</Stato>
      {lista.map((c) => <Messaggio key={c.id} c={c} priorita={priorita} motivazioni={motivazioni} apertaIniziale={c.id === focusId} />)}
    </>
  );
}

// Archivio: segnalazioni chiuse della zona (sola consultazione).
function Archivio({ zona, focusId }) {
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('zona', '==', zona)), [zona]);
  const lista = docs.filter((c) => c.stato === 'chiuso').sort(perData);
  return (
    <>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna segnalazione chiusa.</Stato>
      {lista.map((c) => <StaffCom key={c.id} c={c} mio="zona" puoScrivere espandibile anchorId={`seg-${c.id}`} apertaIniziale={c.id === focusId} />)}
    </>
  );
}

function Pagine() {
  const { user, profile } = useAuth();
  const { page, vai, chiediEsci, resta, esci } = usePaginaStorica('messaggi');
  useEffect(() => { attivaPush(user.uid).catch(() => {}); }, [user.uid]);
  const zona = profile?.zona;
  const [focusId, setFocusId] = useState(null);
  const { docs: tutte } = useQuery(() => (zona ? query(collection(db, 'comunicazioni'), where('zona', '==', zona)) : null), [zona]);
  const nlHome = tutte.filter((c) => c.stato !== 'chiuso' && staffNonLetto(c, 'zona')).length;
  const nlArch = tutte.filter((c) => c.stato === 'chiuso' && staffNonLetto(c, 'zona')).length;
  const menu = MENU.map((m) => (m.key === 'messaggi' ? { ...m, count: nlHome } : m.key === 'archivio' ? { ...m, count: nlArch } : m));

  // Notifica da un messaggio: apre la segnalazione (Archivio se chiusa, altrimenti Home).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('n') === 'task' && p.get('c') && tutte.length) {
      const id = p.get('c');
      const t = tutte.find((x) => x.id === id);
      setFocusId(id);
      vai(t && t.stato !== 'chiuso' ? 'messaggi' : 'archivio'); // chiuso o non trovato -> Archivio
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [tutte]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ShellStaff menu={menu} page={page} onNavigate={(k) => { setFocusId(null); vai(k); }} sub={zona ? area(profile) : null}>
      {page !== 'account' && !zona && <p className="card">Nessuna zona assegnata: contatta la stazione operativa.</p>}
      {page === 'messaggi' && zona && <Messaggi zona={zona} onApriPermessi={() => vai('account')} focusId={focusId} />}
      {page === 'utenti' && zona && <GestioneUtenti zona={zona} />}
      {page === 'comunica' && zona && <Broadcast ambito="zona" />}
      {page === 'archivio' && zona && <Archivio zona={zona} focusId={focusId} />}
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
