import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { etichettaIdentita } from './stati.js';

const cache = new Map();

function useAutore(uid) {
  const [u, setU] = useState(cache.get(uid));
  useEffect(() => {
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

// Identità scelta dall'utente (nome e cognome, nickname o ID).
export function AutoreNome({ uid }) {
  const u = useAutore(uid);
  if (!u) return null;
  return <>{etichettaIdentita(u, uid)}</>;
}
