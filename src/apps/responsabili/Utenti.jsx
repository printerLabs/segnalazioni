import { useEffect, useState } from 'react';
import { collection, doc, getDoc, query, where } from 'firebase/firestore';
import { callFn, db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { APP_NOME, APP_USER_URL, INVITO_DEFAULT } from '@shared/branding.js';
import { Field, Stato, errore, toast } from '@shared/ui.jsx';
import { giorniDaAccesso, probabileDisinstallazione } from '@shared/stati.js';
import { StatUtenti } from '@shared/StatUtenti.jsx';
import { Unplug, ArrowRightLeft, LockOpen, MessageSquare, WhatsApp, Plus, ChevronDown, Trash2, Bell, MapPin, Pencil } from '@shared/icons.jsx';

// Cache geocodifica condivisa tra le righe (evita richieste doppie a ogni re-render).
const geoCache = new Map(); // "via|numero|comune" -> {lat,lng} | null

// Geocodifica un indirizzo (OpenStreetMap, lato browser).
async function geocodifica(q) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
    const j = await r.json();
    if (j && j[0]) return { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon) };
  } catch { /* ignora */ }
  return null;
}

// Luogo protetto dell'utente: mostra l'indirizzo e il link mappa.
// Se le coordinate non sono salvate, le ricava dall'indirizzo (OpenStreetMap).
function LuogoProtetto({ lp }) {
  const salvate = lp.lat != null ? { lat: lp.lat, lng: lp.lng } : null;
  const [co, setCo] = useState(salvate);

  useEffect(() => {
    if (salvate) { setCo(salvate); return; }
    const key = `${lp.via}|${lp.numero || ''}|${lp.comune || ''}`;
    if (geoCache.has(key)) { setCo(geoCache.get(key)); return; }
    let attivo = true;
    const q = [lp.via, lp.numero, lp.comune, 'Italia'].filter(Boolean).join(' ');
    fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } })
      .then((r) => r.json())
      .then((j) => { const c = j && j[0] ? { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon) } : null; geoCache.set(key, c); if (attivo) setCo(c); })
      .catch(() => {});
    return () => { attivo = false; };
  }, [lp.via, lp.numero, lp.comune, lp.lat, lp.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = co ? `${co.lat},${co.lng}` : `${lp.via} ${lp.numero || ''}, ${lp.comune || ''}, Italia`;
  return (
    <div className="small" style={{ marginTop: '.4rem' }}>
      <strong>Luogo protetto:</strong> {lp.via} {lp.numero} ·{' '}
      <a className="geo-link" href={`https://www.google.com/maps?q=${encodeURIComponent(q)}`} target="_blank" rel="noreferrer">
        <MapPin size={14} /> {co ? `${co.lat.toFixed(4)}, ${co.lng.toFixed(4)}` : 'apri mappa'}
      </a>
    </div>
  );
}

// Badge permesso: verde se autorizzato, rosso se no.
function PermBadge({ ok, Ico, label }) {
  return (
    <span className={`perm-badge ${ok ? 'si' : 'no'}`} title={`${label}: ${ok ? 'autorizzate' : 'non autorizzate'}`}>
      <Ico size={14} /> {label}
    </span>
  );
}

// Numero in formato internazionale senza '+' per wa.me.
function numeroWa(tel) {
  let s = String(tel || '').replace(/[\s.\-()]/g, '');
  if (s.startsWith('00')) s = s.slice(2);
  else if (s.startsWith('+')) s = s.slice(1);
  else s = `39${s}`;
  return s;
}

// Compone l'invito dal modello globale (admin), sostituendo i segnaposto.
function componiInvito(modello, u, coordinatore) {
  return (modello || INVITO_DEFAULT)
    .split('{nome}').join(String(u?.nome || '').trim())
    .split('{coordinatore}').join(coordinatore || 'il coordinatore')
    .split('{comune}').join(u?.comuneNome || '')
    .split('{zona}').join(u?.zonaNome || u?.zona || '')
    .split('{app}').join(APP_NOME)
    .split('{link}').join(APP_USER_URL);
}
function invia(via, telefono, testo) {
  if (!telefono) return toast('Numero di telefono mancante.');
  const corpo = encodeURIComponent(testo);
  if (via === 'wa') window.open(`https://wa.me/${numeroWa(telefono)}?text=${corpo}`, '_blank');
  else window.location.href = `sms:${String(telefono).trim()}?&body=${corpo}`;
}

function Registra() {
  const { profile } = useAuth();
  const [aperta, setAperta] = useState(false);
  const [f, setF] = useState({ telefono: '', nome: '', cognome: '', eta: '', via: '', numero: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const comune = profile?.comuneNome || '';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      let luogoProtetto;
      if (f.via.trim()) {
        const tentativi = [
          `${f.via.trim()} ${f.numero.trim()}, ${comune}, Italia`,
          `${f.via.trim()}, ${comune}, Italia`,
          `${comune}, Italia`,
        ];
        let coord = null;
        for (const q of tentativi) { coord = await geocodifica(q); if (coord) break; }
        luogoProtetto = { via: f.via.trim(), numero: f.numero.trim(), comune, lat: coord?.lat ?? null, lng: coord?.lng ?? null };
      }
      await callFn('registraUtente', { telefono: f.telefono.trim(), nome: f.nome.trim(), cognome: f.cognome.trim(), eta: f.eta === '' ? null : Number(f.eta), luogoProtetto });
      toast('Utente registrato. Comunicagli di accedere con il suo numero.');
      setF({ telefono: '', nome: '', cognome: '', eta: '', via: '', numero: '' });
      setAperta(false);
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <div className="card collapse">
      <button type="button" className="collapse-head" onClick={() => setAperta((a) => !a)} aria-expanded={aperta}>
        <span className="collapse-titolo"><Plus size={18} /> Registra utente</span>
        <ChevronDown size={18} className={`collapse-ico${aperta ? ' aperta' : ''}`} />
      </button>
      {aperta && (
        <form className="collapse-body" onSubmit={submit}>
          <p className="muted small">Zona, provincia, comune e regione vengono presi dalla tua utenza.</p>
          <div className="grid2">
            <Field label="Nome"><input required value={f.nome} onChange={set('nome')} /></Field>
            <Field label="Cognome"><input required value={f.cognome} onChange={set('cognome')} /></Field>
            <Field label="Età"><input type="number" min="1" max="120" value={f.eta} onChange={set('eta')} /></Field>
            <Field label="Telefono cellulare"><input type="tel" required placeholder="es. 347 1234567" value={f.telefono} onChange={set('telefono')} /></Field>
            <Field label="Via / Indirizzo"><input placeholder="es. Via Roma" value={f.via} onChange={set('via')} /></Field>
            <Field label="Numero civico"><input placeholder="es. 12" value={f.numero} onChange={set('numero')} /></Field>
          </div>
          <p className="muted small">Comune: {comune || '—'} (dalla tua zona). L’indirizzo serve a posizionare l’utente sulla mappa; l’utente potrà modificarlo da “Proteggi il tuo luogo”.</p>
          <button className="btn" disabled={busy}>{busy ? 'Salvo…' : 'Salva'}</button>
        </form>
      )}
    </div>
  );
}

const ms = (t) => t?.toMillis?.() ?? 0;

// Stato: giallo = non autorizzato, grigio = scollegato (nessun dispositivo o sessione revocata),
// verde = collegato (autorizzato con dispositivo attivo).
function statoUtente(u) {
  if (!u.completato) return { c: 'giallo', t: 'Non ancora autorizzato' };
  const scollegato = !u.deviceId || ms(u.sessioneRevocataAt) > ms(u.ultimoAccesso);
  return scollegato ? { c: 'grigio', t: 'Scollegato' } : { c: 'verde', t: 'Collegato' };
}

function Riga({ u, coordinatore, modello }) {
  const [busy, setBusy] = useState(false);
  const [modInd, setModInd] = useState(false);
  const [ind, setInd] = useState({ via: u.luogoProtetto?.via || '', numero: u.luogoProtetto?.numero || '' });
  const comune = u.comuneNome || u.luogoProtetto?.comune || '';
  const s = statoUtente(u);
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
  const salvaIndirizzo = async (e) => {
    e.preventDefault();
    if (!ind.via.trim()) return toast('Inserisci la via.');
    setBusy(true);
    try {
      const tentativi = [
        `${ind.via.trim()} ${ind.numero.trim()}, ${comune}, Italia`,
        `${ind.via.trim()}, ${comune}, Italia`,
        `${comune}, Italia`,
      ];
      let coord = null;
      for (const q of tentativi) { coord = await geocodifica(q); if (coord) break; }
      await callFn('aggiornaUtenteResp', { uid: u.id, luogoProtetto: { via: ind.via.trim(), numero: ind.numero.trim(), comune, lat: coord?.lat ?? null, lng: coord?.lng ?? null } });
      toast('Indirizzo aggiornato.');
      setModInd(false);
    } catch (err) { errore(err); }
    setBusy(false);
  };
  const cambiaNumero = () => {
    const telefono = window.prompt('Nuovo numero di cellulare', u.telefono || '')?.trim();
    if (telefono && telefono !== u.telefono) {
      azione({ telefono }, 'Numero aggiornato. L\u2019utente deve riaccedere dal nuovo telefono.');
    }
  };

  return (
    <div className="ucard">
      <div className="ucard-top">
        <span className={`pallino ${s.c}`} title={s.t} aria-label={s.t} />
        <strong>{u.cognome} {u.nome}</strong>
        {probabileDisinstallazione(u) && <span className="chip-inattivo" title="Nessuna notifica attiva e inattivo da oltre 30 giorni">probabile disinstallazione</span>}
        <span className="muted small">{u.telefono} · {u.deviceId ? 'Collegato' : 'Libero'}
          {giorniDaAccesso(u) != null ? ` · ultimo accesso ${giorniDaAccesso(u)}g fa` : (u.deviceId ? ' · accesso non registrato' : '')}
        </span>
      </div>
      <div className="ucard-azioni">
        <button type="button" className="btn-ico danger" disabled={busy} title="Scollega (disconnetti)" aria-label="Scollega"
          onClick={() => azione({ disconnetti: true }, 'Utente disconnesso.', 'Disconnettere questo utente?')}>
          <Unplug size={20} />
        </button>
        <button type="button" className="btn-ico" disabled={busy} title="Cambia numero" aria-label="Cambia numero" onClick={cambiaNumero}>
          <ArrowRightLeft size={20} />
        </button>
        <button type="button" className="btn-ico" disabled={busy || !u.deviceId} title="Sblocca dispositivo" aria-label="Sblocca"
          onClick={() => azione({ sblocca: true }, 'Dispositivo sbloccato. L\u2019utente può accedere da un nuovo telefono.', 'Sbloccare il dispositivo di questo utente?')}>
          <LockOpen size={20} />
        </button>
        <button type="button" className="btn-ico" title="Invia SMS" aria-label="SMS"
          onClick={() => invia('sms', u.telefono, componiInvito(modello, u, coordinatore))}>
          <MessageSquare size={20} />
        </button>
        <button type="button" className="btn-ico wa" title="Invia WhatsApp" aria-label="WhatsApp"
          onClick={() => invia('wa', u.telefono, componiInvito(modello, u, coordinatore))}>
          <WhatsApp size={20} />
        </button>
        <button type="button" className="btn-ico" disabled={busy} title="Modifica indirizzo" aria-label="Modifica indirizzo" onClick={() => setModInd((v) => !v)}>
          <Pencil size={20} />
        </button>
        <button type="button" className="btn-ico danger" disabled={busy} title="Cancella utente" aria-label="Cancella utente"
          onClick={() => azione({ elimina: true }, 'Utente cancellato.', `Cancellare definitivamente ${u.cognome} ${u.nome}? L\u2019operazione non è reversibile.`)}>
          <Trash2 size={20} />
        </button>
      </div>
      {modInd && (
        <form className="collapse-body" style={{ marginTop: '.5rem' }} onSubmit={salvaIndirizzo}>
          <p className="muted small">Indirizzo del luogo protetto. Comune: {comune || '—'} (dalla zona).</p>
          <div className="grid2">
            <Field label="Via / Indirizzo"><input placeholder="es. Via Roma" value={ind.via} onChange={(e) => setInd({ ...ind, via: e.target.value })} /></Field>
            <Field label="Numero civico"><input placeholder="es. 12" value={ind.numero} onChange={(e) => setInd({ ...ind, numero: e.target.value })} /></Field>
          </div>
          <div className="row">
            <button className="btn" disabled={busy}>{busy ? 'Salvo…' : 'Salva indirizzo'}</button>
            <button type="button" className="btn ghost" onClick={() => setModInd(false)}>Annulla</button>
          </div>
        </form>
      )}
      {u.luogoProtetto?.via && <LuogoProtetto lp={u.luogoProtetto} />}
      <div className="perm-badges">
        <PermBadge ok={u.permNotifiche === 'granted'} Ico={Bell} label="Notifiche" />
        <PermBadge ok={u.permGps === 'granted'} Ico={MapPin} label="GPS" />
      </div>
    </div>
  );
}

export function GestioneUtenti({ zona }) {
  const { profile } = useAuth();
  const [q, setQ] = useState('');
  const [modello, setModello] = useState('');
  useEffect(() => {
    getDoc(doc(db, 'config', 'inviti'))
      .then((s) => setModello(s.exists() ? (s.data().testo || '') : ''))
      .catch(() => {});
  }, []);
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
      <StatUtenti docs={tutti} />
      <Registra />
      <h3>Lista utenti</h3>
      <Field label="Cerca per nome, cognome o telefono">
        <input type="search" placeholder="Es. Rossi, Mario, 347…" value={q} onChange={(e) => setQ(e.target.value)} />
      </Field>
      <Stato loading={loading} error={error} vuoto={!tutti.length}>Nessun utente in questa zona.</Stato>
      {tutti.length > 0 && (lista.length
        ? lista.map((u) => <Riga key={u.id} u={u} coordinatore={coordinatore} modello={modello} />)
        : <p className="muted small">Nessun utente trovato per «{q}».</p>)}
    </>
  );
}
