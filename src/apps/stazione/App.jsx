import { useEffect, useState } from 'react';
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { LoginGate } from '@shared/LoginGate.jsx';
import { ShellStaff } from '@shared/ShellStaff.jsx';
import { AggiornaApp, AvvisoPermessi, InstallaBanner } from '@shared/permessi.jsx';
import { Inbox, Send, Users, User, Archive, Radar as RadarIco, Phone } from '@shared/icons.jsx';
import { usePaginaStorica } from '@shared/nav.js';
import { ConfermaEsci } from '@shared/ConfermaEsci.jsx';
import { Account } from '@shared/Account.jsx';
import { Avatar } from '@shared/Avatar.jsx';
import { StaffCom, staffNonLetto } from '@shared/StaffCom.jsx';
import { Broadcast } from '@shared/Broadcast.jsx';
import { UtenzaForm } from '@shared/Utenze.jsx';
import { attivaPush } from '@shared/push.js';
import { Field, Stato, Tabs, errore } from '@shared/ui.jsx';
import { perData, luogo, idPubblico } from '@shared/stati.js';
import { StatUtenti } from '@shared/StatUtenti.jsx';
import { Radar } from './Radar.jsx';

const MENU = [
  { key: 'comunicazioni', label: 'Segnalazioni', Ico: Inbox },
  { key: 'radar', label: 'Radar', Ico: RadarIco },
  { key: 'comunica', label: 'Comunica', Ico: Send },
  { key: 'archivio', label: 'Archivio', Ico: Archive },
  { key: 'utenti', label: 'Utenti', Ico: Users },
  { key: 'responsabili', label: 'Responsabili', Ico: Users },
  { key: 'account', label: 'Account', Ico: User },
];
const FILTRI = { tutte: 'Tutte', da_prendere: 'Da prendere', in_carico: 'In carico' };

const combacia = (c, filtro) => ({
  tutte: true,
  da_prendere: !c.presaSipol,
  in_carico: !!c.presaSipol,
}[filtro]);

function Comunicazione({ c, apertaIniziale, evidenzia }) {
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

  return <StaffCom c={c} mio="sipol" puoScrivere={!!c.presaSipol} azioni={azioni} espandibile anchorId={`seg-${c.id}`} apertaIniziale={apertaIniziale} evidenzia={evidenzia} />;
}

function Comunicazioni({ onApriPermessi, focusId, focusApri }) {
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
      {lista.map((c) => <Comunicazione key={c.id} c={c} apertaIniziale={c.id === focusId && focusApri} evidenzia={c.id === focusId && !focusApri} />)}
    </>
  );
}

// Archivio: segnalazioni chiuse trasmesse (sola consultazione).
function Archivio({ focusId, focusApri }) {
  const { docs, loading, error } = useQuery(() => query(collection(db, 'comunicazioni'), where('trasmessaSipol', '==', true)), []);
  const lista = docs.filter((c) => c.stato === 'chiuso').sort(perData);
  return (
    <>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessuna segnalazione chiusa.</Stato>
      {lista.map((c) => <StaffCom key={c.id} c={c} mio="sipol" puoScrivere espandibile anchorId={`seg-${c.id}`} apertaIniziale={c.id === focusId && focusApri} evidenzia={c.id === focusId && !focusApri} />)}
    </>
  );
}

function Responsabili() {
  const [form, setForm] = useState(false);
  const { docs, loading, error } = useQuery(() => query(collection(db, 'users'), where('role', '==', 'responsabile')), []);
  const lista = [...docs].sort((a, b) => `${a.cognome}${a.nome}`.localeCompare(`${b.cognome}${b.nome}`, 'it'));
  return (
    <>
      <button className="btn" style={{ marginBottom: '1rem' }} onClick={() => setForm(true)}>+ Nuovo responsabile</button>
      <Stato loading={loading} error={error} vuoto={!docs.length}>Nessun responsabile.</Stato>
      {lista.map((r) => (
        <div key={r.id} className="resp-card">
          <Avatar src={r.avatar} size={48} />
          <div className="resp-info">
            <strong>{r.cognome} {r.nome}</strong>
            <div className="muted small">{luogo(r)}</div>
            {r.telefono && (
              <a className="resp-tel" href={`tel:${String(r.telefono).replace(/\s/g, '')}`}><Phone size={15} /> {r.telefono}</a>
            )}
          </div>
        </div>
      ))}
      {form && <UtenzaForm ruoli={['responsabile']} onClose={() => setForm(false)} />}
    </>
  );
}

// Utenti del comune: riepilogo + elenco (solo consultazione, identità anonima).
function UtentiComune({ comune }) {
  const [q, setQ] = useState('');
  const { docs, loading, error } = useQuery(
    () => (comune ? query(collection(db, 'users'), where('role', '==', 'utente'), where('comune', '==', comune)) : null),
    [comune]
  );
  const tutti = [...docs].sort((a, b) => ms2(b.ultimoAccesso) - ms2(a.ultimoAccesso));
  const t = q.trim().toLowerCase();
  const lista = t ? tutti.filter((u) => `${idPubblico(u.id)} ${u.zonaNome || ''}`.toLowerCase().includes(t)) : tutti;
  return (
    <>
      <StatUtenti docs={tutti} />
      {!comune && <p className="card">Nessun comune assegnato a questa stazione.</p>}
      <Field label="Cerca per ID o zona">
        <input type="search" placeholder="Es. A1B2C3, Centro…" value={q} onChange={(e) => setQ(e.target.value)} />
      </Field>
      <Stato loading={loading} error={error} vuoto={!tutti.length}>Nessun utente nel comune.</Stato>
      {tutti.length > 0 && (lista.length
        ? lista.map((u) => (
          <div key={u.id} className="resp-card">
            <div className="resp-info">
              <strong>#{idPubblico(u.id)}</strong>
              <div className="muted small">{u.zonaNome || u.zona || 'Zona non assegnata'}</div>
            </div>
            <span className={`chip-stato ${u.completato ? 'cs-ok' : 'cs-ko'}`}>{u.completato ? 'Attivo' : 'Non attivo'}</span>
          </div>
        ))
        : <p className="muted small">Nessun utente trovato per «{q}».</p>)}
    </>
  );
}

const ms2 = (t) => t?.toMillis?.() ?? 0;

function Pagine() {
  const { user, profile } = useAuth();
  const { page, vai, chiediEsci, resta, esci } = usePaginaStorica('comunicazioni');
  const [focusId, setFocusId] = useState(null);
  const [focusApri, setFocusApri] = useState(false);
  useEffect(() => { attivaPush(user.uid).catch(() => {}); }, [user.uid]);

  // Dalla mappa Radar: apri la segnalazione (aperte in Segnalazioni, chiuse in Archivio).
  const apriSegnalazione = (c) => { setFocusId(c.id); setFocusApri(true); vai(c.stato === 'chiuso' ? 'archivio' : 'comunicazioni'); };

  // Pallino "non letto" sui badge nav (Segnalazioni e Archivio).
  const { docs: tutte } = useQuery(() => query(collection(db, 'comunicazioni'), where('trasmessaSipol', '==', true)), []);

  // Notifica da un messaggio: va alla pagina e scorre al task, che resta CHIUSO con la notifica
  // finché non lo apri a mano. Chiuso o non trovato -> Archivio.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('n') === 'task' && p.get('c') && tutte.length) {
      const id = p.get('c');
      const t = tutte.find((x) => x.id === id);
      setFocusId(id);
      setFocusApri(false);
      vai(t && t.stato !== 'chiuso' ? 'comunicazioni' : 'archivio');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [tutte]); // eslint-disable-line react-hooks/exhaustive-deps

  const nlOpen = tutte.filter((c) => c.stato !== 'chiuso' && staffNonLetto(c, 'sipol')).length;
  const nlArch = tutte.filter((c) => c.stato === 'chiuso' && staffNonLetto(c, 'sipol')).length;
  const menu = MENU.map((m) => (m.key === 'comunicazioni' ? { ...m, count: nlOpen } : m.key === 'archivio' ? { ...m, count: nlArch } : m));

  return (
    <ShellStaff menu={menu} page={page} onNavigate={(k) => { setFocusId(null); vai(k); }}>
      {page === 'comunicazioni' && <Comunicazioni onApriPermessi={() => vai('account')} focusId={focusId} focusApri={focusApri} />}
      {page === 'radar' && <Radar onApri={apriSegnalazione} />}
      {page === 'comunica' && <Broadcast ambito="comune" />}
      {page === 'responsabili' && <Responsabili />}
      {page === 'utenti' && <UtentiComune comune={profile?.comune} />}
      {page === 'archivio' && <Archivio focusId={focusId} focusApri={focusApri} />}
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
