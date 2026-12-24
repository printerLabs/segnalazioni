import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useQuery } from '@shared/hooks.js';
import { Field, Stato, errore, toast } from '@shared/ui.jsx';

const col = collection(db, 'numeriUtili');

// Numeri utili / emergenza mostrati agli utenti.
export function NumeriUtili() {
  const { docs, loading, error } = useQuery(() => col, []);
  const lista = [...docs].sort((a, b) => (a.ordine ?? 999) - (b.ordine ?? 999));
  const [f, setF] = useState({ nome: '', numero: '' });

  const aggiungi = async (e) => {
    e.preventDefault();
    try {
      await addDoc(col, { nome: f.nome.trim(), numero: f.numero.trim(), ordine: lista.length });
      setF({ nome: '', numero: '' });
      toast('Numero aggiunto.');
    } catch (err) { errore(err); }
  };
  const elimina = (n) => { if (window.confirm(`Eliminare "${n.nome}"?`)) deleteDoc(doc(col, n.id)).catch(errore); };

  return (
    <section className="card" style={{ maxWidth: 560 }}>
      <h2>Numeri utili</h2>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun numero.</Stato>
      <ul className="voci">
        {lista.map((n) => (
          <li key={n.id}>
            <span className="nome">{n.nome} — {n.numero}</span>
            <button className="icon" aria-label={`Elimina ${n.nome}`} onClick={() => elimina(n)}>🗑</button>
          </li>
        ))}
      </ul>
      <form onSubmit={aggiungi}>
        <div className="grid2">
          <Field label="Nome"><input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
          <Field label="Numero"><input required value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} /></Field>
        </div>
        <button className="btn small">Aggiungi</button>
      </form>
    </section>
  );
}
