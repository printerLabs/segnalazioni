import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useLista } from '@shared/Geo.jsx';
import { errore, toast } from '@shared/ui.jsx';

const liste = collection(db, 'liste');

// Motivi della segnalazione: voci della collezione `liste` con tipo 'motivo'.
export function Motivi() {
  const { voci } = useLista('motivo', null);
  const [testo, setTesto] = useState('');

  const aggiungi = async (e) => {
    e.preventDefault();
    const esist = new Set(voci.map((v) => v.nome.toLowerCase()));
    const nomi = [...new Set(testo.split('\n').map((s) => s.trim()).filter(Boolean))].filter((n) => !esist.has(n.toLowerCase()));
    try {
      for (const nome of nomi) await addDoc(liste, { tipo: 'motivo', nome, parentId: null });
      setTesto('');
      toast(`${nomi.length} motivi aggiunti.`);
    } catch (err) { errore(err); }
  };
  const rinomina = (v) => {
    const nome = window.prompt('Nuovo nome', v.nome)?.trim();
    if (nome && nome !== v.nome) updateDoc(doc(liste, v.id), { nome }).catch(errore);
  };
  const elimina = (v) => { if (window.confirm(`Eliminare "${v.nome}"?`)) deleteDoc(doc(liste, v.id)).catch(errore); };

  return (
    <section className="card" style={{ maxWidth: 560 }}>
      <h2>Motivi segnalazione</h2>
      <ul className="voci">
        {voci.map((v) => (
          <li key={v.id}>
            <span className="nome">{v.nome}</span>
            <button className="icon" aria-label={`Rinomina ${v.nome}`} onClick={() => rinomina(v)}>✎</button>
            <button className="icon" aria-label={`Elimina ${v.nome}`} onClick={() => elimina(v)}>🗑</button>
          </li>
        ))}
      </ul>
      <form onSubmit={aggiungi}>
        <textarea style={{ minHeight: '4rem' }} required placeholder="Nuovi motivi, uno per riga" value={testo} onChange={(e) => setTesto(e.target.value)} />
        <button className="btn small" style={{ marginTop: '.5rem' }}>Aggiungi</button>
      </form>
    </section>
  );
}
