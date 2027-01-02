import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Allegati, Stato, errore } from '@shared/ui.jsx';
import { ChevronDown, ChevronRight, Trash2, Clock, CircleCheck, CircleX, Megaphone, MapPin } from '@shared/icons.jsx';
import { dataIt, dataBreve, idPubblico } from '@shared/stati.js';

// Icona di stato: aperto (giallo), chiuso (verde), rifiutato (rosso).
function StatoIco({ stato }) {
  if (!stato) return null;
  const I = stato === 'chiuso' ? CircleCheck : stato === 'rifiutato' ? CircleX : Clock;
  const cls = stato === 'chiuso' ? 'ico-verde' : stato === 'rifiutato' ? 'ico-rosso' : 'ico-giallo';
  const et = stato === 'chiuso' ? 'Chiuso' : stato === 'rifiutato' ? 'Rifiutato' : 'Aperto';
  return <span className={`stato-ico ${cls}`}><I size={18} /> {et}</span>;
}

// Un gruppo = tutti gli avvisi di una segnalazione, in card collapse.
function GruppoCard({ comId, items, onOpen }) {
  const [aperta, setAperta] = useState(false);
  const [seg, setSeg] = useState(null);

  // In ascolto in tempo reale: al cambio di stato la card aggiorna icona, colore e testo da sola.
  useEffect(() => {
    if (!comId) return undefined;
    return onSnapshot(doc(db, 'comunicazioni', comId), (s) => setSeg(s.exists() ? s.data() : null), () => {});
  }, [comId]);

  const nonLetti = items.filter((a) => !a.letto).length;

  const apri = () => {
    const prossima = !aperta;
    setAperta(prossima);
    // All'apertura segna letti gli avvisi del gruppo: i pallini rossi spariscono.
    if (prossima) for (const a of items) if (!a.letto) updateDoc(doc(db, 'avvisi', a.id), { letto: true }).catch(() => {});
  };

  const mostraDot = (a) => !a.letto;
  const isCitt = items.some((a) => a.broadcast);
  const titolo = comId ? (seg?.evento || 'Segnalazione') : isCitt ? 'Avvisi cittadini' : 'Avvisi generali';

  // Stato: preferisci quello letto dalla segnalazione; in mancanza, deducilo dagli avvisi del gruppo.
  const statoDaAvvisi = () => {
    const titoli = items.map((a) => (a.titolo || '').toLowerCase());
    if (titoli.some((t) => t.includes('chiusa'))) return 'chiuso';
    if (titoli.some((t) => t.includes('rifiutata'))) return 'rifiutato';
    return null;
  };
  const stato = seg?.stato || (comId ? statoDaAvvisi() : null);
  const classe = stato === 'chiuso' ? ' av-chiuso'
    : stato === 'rifiutato' ? ' av-rifiutato'
      : (comId && stato) ? ' av-aperto' : '';

  return (
    <article className={`card collapse${classe}`}>
      <button type="button" className="collapse-head" onClick={apri} aria-expanded={aperta}>
        <span className="collapse-titolo">
          {nonLetti > 0 && <span className="pallino rosso" aria-label="Nuovi messaggi" />}
          {comId && <StatoIco stato={stato} />}
          <strong>{titolo}</strong>
        </span>
        <ChevronDown size={18} className={`collapse-ico${aperta ? ' aperta' : ''}`} />
      </button>
      {comId && (
        <div className="collapse-sub muted small">
          id: {idPubblico(comId)}{seg?.createdAt ? ` · ${dataBreve(seg.createdAt)}` : ''}
        </div>
      )}
      {aperta && (
        <div className="collapse-body">
          {items.map((a) => (
            <div key={a.id} className="avviso-riga">
              <div className="avviso-top">
                {mostraDot(a) && <span className="pallino rosso" aria-label="Non letto" />}
                <strong>{a.titolo}</strong>
              </div>
              {a.testo && <div className="small">{a.testo}</div>}
              {a.coordinate && (
                <div className="small"><MapPin size={13} />{' '}
                  <a href={`https://maps.google.com/?q=${a.coordinate.lat},${a.coordinate.lng}`} target="_blank" rel="noreferrer">{a.coordinate.lat}, {a.coordinate.lng}</a>
                </div>
              )}
              {a.allegati?.length > 0 && <Allegati items={a.allegati} />}
              <div className="small muted">{dataIt(a.createdAt)}</div>
            </div>
          ))}
          {comId && (
            <button className="btn small ghost" style={{ marginTop: '.4rem' }} onClick={() => onOpen(comId)}>
              Apri segnalazione <ChevronRight size={14} />
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export function Avvisi({ onOpen }) {
  const { user } = useAuth();
  const { docs, loading, error } = useQuery(() => query(collection(db, 'avvisi'), where('destUid', '==', user.uid)), [user.uid]);

  const gruppi = useMemo(() => {
    const m = new Map();
    for (const a of docs) {
      const k = a.comId || (a.broadcast ? '__citt__' : '__altro__');
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(a);
    }
    return [...m.entries()]
      .map(([k, items]) => ({
        gk: k,
        comId: k === '__altro__' || k === '__citt__' ? null : k,
        items: [...items].sort((x, y) => (x.createdAt?.toMillis?.() ?? 0) - (y.createdAt?.toMillis?.() ?? 0)),
        ultima: Math.max(...items.map((x) => x.createdAt?.toMillis?.() ?? 0)),
      }))
      .sort((a, b) => a.ultima - b.ultima);
  }, [docs]);

  const cancellaTutti = async () => {
    if (!docs.length || !window.confirm('Cancellare tutti gli avvisi?')) return;
    try {
      const b = writeBatch(db);
      for (const a of docs) b.delete(doc(db, 'avvisi', a.id));
      await b.commit();
    } catch (err) { errore(err); }
  };

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Avvisi</h2>
        {gruppi.length > 0 && (
          <button className="btn small ghost" onClick={cancellaTutti}><Trash2 size={16} /> Cancella tutti</button>
        )}
      </div>
      <Stato loading={loading} error={error} vuoto={!gruppi.length}>Nessun avviso.</Stato>
      {gruppi.map((g) => <GruppoCard key={g.gk} comId={g.comId} items={g.items} onOpen={onOpen} />)}
    </>
  );
}

// Banner collapse del singolo avviso comunale (broadcast).
function BroadcastCard({ a, apriSubito }) {
  const [aperta, setAperta] = useState(false);
  const ref = useRef(null);

  const segnaLetto = () => { if (!a.letto) updateDoc(doc(db, 'avvisi', a.id), { letto: true }).catch(() => {}); };
  const apri = () => { const n = !aperta; setAperta(n); if (n) segnaLetto(); };

  // Da notifica ("Apri Subito"): apre il banner, scorre e segna letto.
  useEffect(() => {
    if (apriSubito) { setAperta(true); segnaLetto(); if (ref.current) ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }, [apriSubito]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <article ref={ref} className={`card collapse av-citt${!a.letto ? ' non-letto' : ''}`}>
      <button type="button" className="collapse-head" onClick={apri} aria-expanded={aperta}>
        <span className="collapse-titolo">
          {!a.letto && <span className="pallino rosso" aria-label="Non letto" />}
          <Megaphone size={18} className="av-citt-ico" />
          <strong>{a.titolo || 'Avviso comunale'}</strong>
        </span>
        <ChevronDown size={18} className={`collapse-ico${aperta ? ' aperta' : ''}`} />
      </button>
      <div className="collapse-sub muted small">
        {a.autoreNome ? `${a.autoreNome} · ` : ''}{dataIt(a.createdAt)}
      </div>
      {aperta && (
        <div className="collapse-body">
          {a.testo && <div className="testo">{a.testo}</div>}
          {a.coordinate && (
            <div className="small" style={{ marginTop: '.4rem' }}>
              <MapPin size={13} />{' '}
              <a href={`https://maps.google.com/?q=${a.coordinate.lat},${a.coordinate.lng}`} target="_blank" rel="noreferrer">{a.coordinate.lat}, {a.coordinate.lng}</a>
            </div>
          )}
          <Allegati items={a.allegati} />
        </div>
      )}
    </article>
  );
}

// Pagina "Avvisi cittadini": solo le comunicazioni comunali/di zona (broadcast), in banner collapse.
export function AvvisiCittadini({ targetId }) {
  const { user } = useAuth();
  const { docs, loading, error } = useQuery(() => query(collection(db, 'avvisi'), where('destUid', '==', user.uid)), [user.uid]);

  const lista = useMemo(
    () => docs.filter((a) => a.broadcast).sort((x, y) => (y.createdAt?.toMillis?.() ?? 0) - (x.createdAt?.toMillis?.() ?? 0)),
    [docs]
  );
  // Bersaglio "Apri Subito": l'avviso del broadcast indicato, altrimenti il più recente.
  const target = targetId ? lista.find((a) => a.broadcastId === targetId) : lista[0];

  const cancellaTutti = async () => {
    if (!lista.length || !window.confirm('Cancellare tutti gli avvisi cittadini?')) return;
    try {
      const b = writeBatch(db);
      for (const a of lista) b.delete(doc(db, 'avvisi', a.id));
      await b.commit();
    } catch (err) { errore(err); }
  };

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Avvisi cittadini</h2>
        {lista.length > 0 && (
          <button className="btn small ghost" onClick={cancellaTutti}><Trash2 size={16} /> Cancella tutti</button>
        )}
      </div>
      <p className="muted small">Comunicazioni di sicurezza dal responsabile di zona e dalla centrale operativa.</p>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun avviso.</Stato>
      {lista.map((a) => <BroadcastCard key={a.id} a={a} apriSubito={targetId != null && target?.id === a.id} />)}
    </>
  );
}
