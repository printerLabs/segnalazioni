import { useRef, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useLista } from '@shared/Geo.jsx';
import { errore, toast } from '@shared/ui.jsx';

const liste = collection(db, 'liste');

async function svuota(tipo) {
  const vecchi = await getDocs(query(liste, where('tipo', '==', tipo)));
  for (const d of vecchi.docs) await deleteDoc(doc(liste, d.id));
}

// Priorità: caricate da file JSON { priorita: [{ codice, livello, descrizione, ordine }] }.
export function Priorita() {
  const { voci } = useLista('priorita', null);
  const lista = [...voci].sort((a, b) => (a.ordine ?? 9) - (b.ordine ?? 9));
  const [busy, setBusy] = useState(false);
  const input = useRef();

  const carica = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const dati = JSON.parse(await file.text());
      const arr = Array.isArray(dati) ? dati : dati.priorita;
      if (!Array.isArray(arr)) throw new Error('Formato non valido: atteso { priorita: [...] }.');
      if (!window.confirm(`Caricare ${arr.length} priorità? Quelle attuali verranno sostituite.`)) { setBusy(false); return; }
      await svuota('priorita');
      for (const r of arr) {
        const nome = String(r.livello || r.nome || '').trim();
        if (nome) await addDoc(liste, {
          tipo: 'priorita', nome, codice: String(r.codice || '').trim(),
          testo: String(r.descrizione || '').trim(), ordine: Number(r.ordine) || 99, parentId: null,
        });
      }
      toast(`${arr.length} priorità caricate.`);
    } catch (err) { errore(err); }
    setBusy(false);
  };

  return (
    <section className="card" style={{ maxWidth: 640 }}>
      <h2>Priorità</h2>
      <p className="muted small">Carica un file JSON <code>{'{ priorita: [{ codice, livello, descrizione, ordine }] }'}</code>.</p>
      <input ref={input} type="file" hidden accept="application/json,.json" onChange={(e) => { carica(e.target.files[0]); e.target.value = ''; }} />
      <button className="btn" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Carico…' : 'Carica file JSON'}</button>
      <ul className="voci" style={{ marginTop: '1rem' }}>
        {lista.map((v) => (
          <li key={v.id}><span className="nome"><strong>{v.codice} · {v.nome}</strong> — <span className="muted small">{v.testo}</span></span></li>
        ))}
      </ul>
      {lista.length === 0 && <p className="muted small">Nessuna priorità caricata.</p>}
    </section>
  );
}
