import { collection } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Stato } from '@shared/ui.jsx';

// Numeri utili / emergenza: quelli del proprio comune più quelli globali.
export function Numeri() {
  const { profile } = useAuth();
  const comune = profile?.comune || '';
  const { docs, loading, error } = useQuery(() => collection(db, 'numeriUtili'), []);
  const lista = docs
    .filter((n) => !n.comune || n.comune === comune)
    .sort((a, b) => (a.ordine ?? 999) - (b.ordine ?? 999) || a.nome.localeCompare(b.nome, 'it'));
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
