import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { etichettaIdentita, idPubblico } from './stati.js';

const cache = new Map();

function useAutore(uid) {
  const [u, setU] = useState(uid ? cache.get(uid) : null);
  useEffect(() => {
    if (!uid) { setU(null); return; }
    if (cache.has(uid)) return setU(cache.get(uid));
    let on = true;
    getDoc(doc(db, 'users', uid))
      .then((s) => {
        cache.set(uid, s.data() || null);
        if (on) setU(s.data() || null);
      })
      .catch(() => {});
    return () => { on = false; };
  }, [uid]);
  return u;
}

// Dati personali dell'autore: solo per lo staff (le regole negano la lettura agli altri utenti).
export function Autore({ uid }) {
  const u = useAutore(uid);
  if (!u) return null;
  return (
    <p className="autore small">
      <strong>{u.nome} {u.cognome}</strong>{u.eta ? `, ${u.eta} anni` : ''}
      {u.telefono ? <> · <a href={`tel:${u.telefono}`}>{u.telefono}</a></> : null}
      {u.email ? ` · ${u.email}` : ''}
    </p>
  );
}

// Mostra sempre l'ID pubblico; un tap rivela nome e cognome (uso staff).
export function IdRivela({ uid }) {
  const u = useAutore(uid);
  const [mostra, setMostra] = useState(false);
  const id = `#${idPubblico(uid)}`;
  const nc = u ? `${u.nome || ''} ${u.cognome || ''}`.trim() : '';
  if (!uid) return <>{'\u2014'}</>;
  if (!nc) return <>{id}</>;
  const toggle = (e) => { e.stopPropagation(); setMostra((v) => !v); };
  return (
    <span className="rivela" role="button" tabIndex={0} title={nc}
      onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggle(e); }}>
      {mostra ? `${id} · ${nc}` : id}
    </span>
  );
}

// Identità scelta dall'utente (nome e cognome, nickname o ID).
// Con `staff`: se l'identità è ID o nickname, un tap rivela nome e cognome.
export function AutoreNome({ uid, staff }) {
  const u = useAutore(uid);
  const [mostra, setMostra] = useState(false);
  if (!u) return null;
  const et = etichettaIdentita(u, uid);
  const nc = `${u.nome || ''} ${u.cognome || ''}`.trim();
  if (!staff || !nc || nc === et) return <>{et}</>;
  const toggle = (e) => { e.stopPropagation(); setMostra((v) => !v); };
  return (
    <span className="rivela" role="button" tabIndex={0} title={nc}
      onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggle(e); }}>
      {mostra ? `${et} · ${nc}` : et}
    </span>
  );
}
