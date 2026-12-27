import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Stato } from '@shared/ui.jsx';
import { Avatar } from '@shared/Avatar.jsx';
import { Phone } from '@shared/icons.jsx';

// Responsabili (coordinatori) del comune dell'utente.
export function Coordinatori() {
  const { profile } = useAuth();
  const comune = profile?.comune || '';
  const { docs, loading, error } = useQuery(
    () => (comune ? query(collection(db, 'users'), where('role', '==', 'responsabile'), where('comune', '==', comune)) : null),
    [comune]
  );
  const lista = [...docs].sort((a, b) => `${a.cognome}${a.nome}`.localeCompare(`${b.cognome}${b.nome}`, 'it'));
  return (
    <>
      <h2>Coordinatori</h2>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun coordinatore per il tuo comune.</Stato>
      {lista.map((r) => (
        <div key={r.id} className="listrow" style={{ cursor: 'default' }}>
          <span className="ico"><Avatar src={r.avatar} size={40} alt={`${r.nome} ${r.cognome}`} zoom /></span>
          <span className="main">
            <span className="t">{r.nome} {r.cognome}</span>
            <span className="s">{r.zonaNome ? `Zona: ${r.zonaNome}` : ''}</span>
          </span>
          {r.telefono && <a className="btn small ghost" href={`tel:${r.telefono}`}><Phone size={15} /> Chiama</a>}
        </div>
      ))}
    </>
  );
}
