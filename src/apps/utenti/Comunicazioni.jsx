import { useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Allegati, Field, Stato } from '@shared/ui.jsx';
import { STAZIONE_NOME } from '@shared/branding.js';
import { dataIt } from '@shared/stati.js';
import { MapPin, Trash2, Search, ChevronDown } from '@shared/icons.jsx';

const CHIAVE_NASCOSTI = 'comNascosti';
const leggiNascosti = () => { try { return JSON.parse(localStorage.getItem(CHIAVE_NASCOSTI) || '[]'); } catch { return []; } };

// Comunicazioni per l'utente: interventi chiusi nel comune, avvisi broadcast
// della stazione (comune) e del responsabile (zona).
export function Comunicazioni() {
  const { profile } = useAuth();
  const comune = profile?.comune || '';
  const zona = profile?.zona || '';

  const [q, setQ] = useState('');
  const [dal, setDal] = useState('');
  const [al, setAl] = useState('');
  const [fz, setFz] = useState('');
  const [apertaCerca, setApertaCerca] = useState(false);
  const [nascosti, setNascosti] = useState(leggiNascosti);

  const nascondi = (id) => {
    const n = [...new Set([...nascosti, id])];
    setNascosti(n);
    try { localStorage.setItem(CHIAVE_NASCOSTI, JSON.stringify(n)); } catch { /* storage pieno */ }
  };

  const chiusi = useQuery(() => (comune ? query(collection(db, 'comunicazioniComune'), where('comune', '==', comune)) : null), [comune]);
  const bComune = useQuery(() => (comune ? query(collection(db, 'broadcast'), where('ambito', '==', 'comune'), where('comune', '==', comune)) : null), [comune]);
  const bZona = useQuery(() => (zona ? query(collection(db, 'broadcast'), where('ambito', '==', 'zona'), where('zona', '==', zona)) : null), [zona]);

  const loading = chiusi.loading || bComune.loading || bZona.loading;
  const error = chiusi.error || bComune.error || bZona.error;

  const voci = [
    ...chiusi.docs.map((c) => ({ id: c.id, tipo: 'intervento', titolo: c.evento, testo: c.testo, nota: c.chiusaNota, fonte: STAZIONE_NOME, createdAt: c.createdAt, zonaNome: c.zonaNome })),
    ...bComune.docs.map((b) => ({ id: b.id, tipo: 'avviso', titolo: `Avviso ${STAZIONE_NOME}`, testo: b.testo, fonte: STAZIONE_NOME, createdAt: b.createdAt, allegati: b.allegati, coordinate: b.coordinate, zonaNome: b.zonaNome })),
    ...bZona.docs.map((b) => ({ id: b.id, tipo: 'avviso', titolo: 'Avviso del responsabile', testo: b.testo, fonte: b.autoreNome || 'Responsabile', createdAt: b.createdAt, allegati: b.allegati, coordinate: b.coordinate, zonaNome: b.zonaNome || profile?.zonaNome })),
  ].sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));

  const zone = [...new Set(voci.map((v) => v.zonaNome).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
  const tt = q.trim().toLowerCase();
  const dMin = dal ? new Date(`${dal}T00:00:00`).getTime() : null;
  const dMax = al ? new Date(`${al}T23:59:59`).getTime() : null;

  const lista = voci
    .filter((v) => !nascosti.includes(v.id))
    .filter((v) => !fz || v.zonaNome === fz)
    .filter((v) => {
      const t = v.createdAt?.toMillis?.() ?? 0;
      if (dMin && t < dMin) return false;
      if (dMax && t > dMax) return false;
      return true;
    })
    .filter((v) => !tt || `${v.titolo} ${v.testo || ''} ${v.fonte || ''} ${v.nota || ''}`.toLowerCase().includes(tt));

  const filtriAttivi = tt || dal || al || fz;

  return (
    <>
      <h2>Comunicazioni</h2>
      <p className="muted small">Avvisi e interventi conclusi nel tuo comune e nella tua zona.</p>

      <div className="card collapse">
        <button type="button" className="collapse-head" onClick={() => setApertaCerca((a) => !a)} aria-expanded={apertaCerca}>
          <span className="collapse-titolo"><Search size={18} /> Cerca{filtriAttivi ? ' (filtri attivi)' : ''}</span>
          <ChevronDown size={18} className={`collapse-ico${apertaCerca ? ' aperta' : ''}`} />
        </button>
        {apertaCerca && (
          <div className="collapse-body">
            <Field label="Cerca nel testo">
              <input type="search" placeholder="Parola, evento, mittente…" value={q} onChange={(e) => setQ(e.target.value)} />
            </Field>
            <div className="grid2">
              <Field label="Dal"><input type="date" value={dal} onChange={(e) => setDal(e.target.value)} /></Field>
              <Field label="Al"><input type="date" value={al} onChange={(e) => setAl(e.target.value)} /></Field>
            </div>
            {zone.length > 0 && (
              <Field label="Zona">
                <select value={fz} onChange={(e) => setFz(e.target.value)}>
                  <option value="">Tutte</option>
                  {zone.map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
              </Field>
            )}
            {filtriAttivi && (
              <button type="button" className="btn ghost small" onClick={() => { setQ(''); setDal(''); setAl(''); setFz(''); }}>Azzera filtri</button>
            )}
          </div>
        )}
      </div>

      <Stato loading={loading} error={error} vuoto={!voci.length}>Nessuna comunicazione.</Stato>
      {voci.length > 0 && !lista.length && <p className="muted small">Nessuna comunicazione per i filtri scelti.</p>}
      {lista.map((v) => (
        <article key={v.id} className="card">
          <header className="card-head">
            <time>{dataIt(v.createdAt)}</time>
            <button type="button" className="icon" aria-label="Nascondi" title="Rimuovi dalla mia lista" onClick={() => nascondi(v.id)}><Trash2 size={16} /></button>
          </header>
          <strong>{v.titolo}</strong>
          <p className="testo" style={{ margin: '.35rem 0 0' }}>{v.testo}</p>
          {v.coordinate && <div className="small"><MapPin size={13} /> <a href={`https://maps.google.com/?q=${v.coordinate.lat},${v.coordinate.lng}`} target="_blank" rel="noreferrer">{v.coordinate.lat}, {v.coordinate.lng}</a></div>}
          <Allegati items={v.allegati} />
          {v.nota && <p className="nota"><strong>{v.fonte}:</strong> {v.nota}</p>}
        </article>
      ))}
    </>
  );
}
