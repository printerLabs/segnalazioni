import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { LIVELLI, useLista } from '@shared/Geo.jsx';
import { errore, toast } from '@shared/ui.jsx';

const liste = collection(db, 'liste');

// Elimina una voce e tutte quelle che ne dipendono (es. regione -> province -> comuni -> zone).
async function eliminaRamo(id) {
  const figli = await getDocs(query(liste, where('parentId', '==', id)));
  for (const f of figli.docs) await eliminaRamo(f.id);
  await deleteDoc(doc(liste, id));
}

function Colonna({ liv, parentId, selezionata, onSelect }) {
  const attiva = !liv.parent || !!parentId;
  const { voci, loading } = useLista(liv.tipo, parentId || null, attiva);
  const [testo, setTesto] = useState('');

  // Una voce per riga: permette di incollare un elenco intero.
  const aggiungi = async (e) => {
    e.preventDefault();
    const esistenti = new Set(voci.map((v) => v.nome.toLowerCase()));
    const nomi = [...new Set(testo.split('\n').map((s) => s.trim()).filter(Boolean))].filter((n) => !esistenti.has(n.toLowerCase()));
    try {
      for (const nome of nomi) await addDoc(liste, { tipo: liv.tipo, nome, parentId: parentId || null });
      setTesto('');
      toast(`${nomi.length} voci aggiunte.`);
    } catch (err) {
      errore(err);
    }
  };
  const rinomina = (v) => {
    const nome = window.prompt('Nuovo nome', v.nome)?.trim();
    if (nome && nome !== v.nome) updateDoc(doc(liste, v.id), { nome }).catch(errore);
  };
  const elimina = (v) => {
    if (!window.confirm(`Eliminare "${v.nome}" e tutte le voci collegate?`)) return;
    if (selezionata === v.id) onSelect('');
    eliminaRamo(v.id).catch(errore);
  };

  return (
    <section className="card">
      <h2>{liv.label}</h2>
      {!attiva ? <p className="muted small">Seleziona prima: {LIVELLI.find((l) => l.tipo === liv.parent).label.toLowerCase()}.</p> : (
        <>
          {loading && <p className="muted small">Caricamento…</p>}
          <ul className="voci">
            {voci.map((v) => (
              <li key={v.id} className={v.id === selezionata ? 'on' : ''}>
                <button className="nome" onClick={() => onSelect(v.id)}>{v.nome}</button>
                <button className="icon" aria-label={`Rinomina ${v.nome}`} onClick={() => rinomina(v)}>✎</button>
                <button className="icon" aria-label={`Elimina ${v.nome}`} onClick={() => elimina(v)}>🗑</button>
              </li>
            ))}
          </ul>
          <form onSubmit={aggiungi}>
            <textarea style={{ minHeight: '4rem' }} required placeholder="Nuove voci, una per riga" aria-label={`Nuove voci ${liv.label}`} value={testo} onChange={(e) => setTesto(e.target.value)} />
            <button className="btn small" style={{ marginTop: '.5rem' }}>Aggiungi</button>
          </form>
        </>
      )}
    </section>
  );
}

export function Liste() {
  const [sel, setSel] = useState({ regione: '', provincia: '', comune: '', zona: '' });
  const select = (i) => (id) => {
    const next = { ...sel, [LIVELLI[i].tipo]: id };
    for (const l of LIVELLI.slice(i + 1)) next[l.tipo] = '';
    setSel(next);
  };
  return (
    <div className="cols">
      {LIVELLI.map((liv, i) => (
        <Colonna key={`${liv.tipo}-${liv.parent ? sel[liv.parent] : ''}`} liv={liv} parentId={liv.parent ? sel[liv.parent] : null} selezionata={sel[liv.tipo]} onSelect={select(i)} />
      ))}
    </div>
  );
}
