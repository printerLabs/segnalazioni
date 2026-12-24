import { collection } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useQuery } from '@shared/hooks.js';
import { Stato } from '@shared/ui.jsx';

// Numeri utili / emergenza, gestiti dal super admin.
export function Numeri() {
  const { docs, loading, error } = useQuery(() => collection(db, 'numeriUtili'), []);
  const lista = [...docs].sort((a, b) => (a.ordine ?? 999) - (b.ordine ?? 999) || a.nome.localeCompare(b.nome, 'it'));
  return (
    <>
      <h2>Numeri utili</h2>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun numero disponibile.</Stato>
      <div className="numeri">
        {lista.map((n) => (
          <a key={n.id} className="num-btn" href={`tel:${n.numero}`}>
            <span>{n.nome}</span>
            <span className="n">{n.numero}</span>
          </a>
        ))}
      </div>
    </>
  );
}
