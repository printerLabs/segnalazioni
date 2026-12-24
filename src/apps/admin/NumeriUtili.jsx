import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useQuery } from '@shared/hooks.js';
import { GeoSelects } from '@shared/Geo.jsx';
import { GEO_VUOTO } from '@shared/stati.js';
import { Field, Stato, errore, toast } from '@shared/ui.jsx';

const col = collection(db, 'numeriUtili');

// Numeri utili / emergenza, per comune. Un numero "globale" (senza comune) vale per tutti.
export function NumeriUtili() {
  const { docs, loading, error } = useQuery(() => col, []);
  const [f, setF] = useState({ nome: '', numero: '' });
  const [globale, setGlobale] = useState(false);
  const [geo, setGeo] = useState({ ...GEO_VUOTO });

  const lista = [...docs].sort((a, b) =>
    (a.comuneNome || '').localeCompare(b.comuneNome || '', 'it') || (a.ordine ?? 999) - (b.ordine ?? 999));

  const aggiungi = async (e) => {
    e.preventDefault();
    if (!globale && !geo.comune) { toast('Seleziona il comune o spunta "Tutti i comuni".'); return; }
    try {
      await addDoc(col, {
        nome: f.nome.trim(), numero: f.numero.trim(),
        comune: globale ? '' : geo.comune, comuneNome: globale ? '' : geo.comuneNome,
        ordine: lista.length,
      });
      setF({ nome: '', numero: '' });
      toast('Numero aggiunto.');
    } catch (err) { errore(err); }
  };
  const elimina = (n) => { if (window.confirm(`Eliminare "${n.nome}"?`)) deleteDoc(doc(col, n.id)).catch(errore); };

  return (
    <section className="card" style={{ maxWidth: 640 }}>
      <h2>Numeri utili</h2>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Nessun numero.</Stato>
      <ul className="voci">
        {lista.map((n) => (
          <li key={n.id}>
            <span className="nome">{n.nome} — {n.numero} <span className="muted small">({n.comuneNome || 'tutti i comuni'})</span></span>
            <button className="icon" aria-label={`Elimina ${n.nome}`} onClick={() => elimina(n)}>🗑</button>
          </li>
        ))}
      </ul>
      <form onSubmit={aggiungi}>
        <div className="grid2">
          <Field label="Nome"><input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
          <Field label="Numero"><input required value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} /></Field>
        </div>
        <label className="row" style={{ gap: '.4rem', marginBottom: '.5rem' }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={globale} onChange={(e) => setGlobale(e.target.checked)} /> Vale per tutti i comuni
        </label>
        {!globale && <GeoSelects value={geo} onChange={setGeo} />}
        <button className="btn small" style={{ marginTop: '.5rem' }}>Aggiungi</button>
      </form>
    </section>
  );
}
