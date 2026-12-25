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

// Motivazioni di rifiuto: caricate da file JSON { motivazioni: [{ motivo }] } o elenco di stringhe.
export function Motivazioni() {
  const { voci } = useLista('motivazione', null);
  const [busy, setBusy] = useState(false);
  const input = useRef();

  const carica = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const dati = JSON.parse(await file.text());
      const arr = Array.isArray(dati) ? dati : dati.motivazioni;
      if (!Array.isArray(arr)) throw new Error('Formato non valido: atteso { motivazioni: [...] }.');
      if (!window.confirm(`Caricare ${arr.length} motivazioni? Quelle attuali verranno sostituite.`)) { setBusy(false); return; }
      await svuota('motivazione');
      let n = 0;
      for (const r of arr) {
        const nome = String(typeof r === 'string' ? r : (r.motivo || r.nome || '')).trim();
        const testo = String(typeof r === 'string' ? '' : (r.descrizione || r.testo || '')).trim();
        if (nome) { await addDoc(liste, { tipo: 'motivazione', nome, testo, parentId: null }); n++; }
      }
      toast(`${n} motivazioni caricate.`);
    } catch (err) { errore(err); }
    setBusy(false);
  };

  return (
    <section className="card" style={{ maxWidth: 640 }}>
      <h2>Motivazioni di rifiuto</h2>
      <p className="muted small">Carica un file JSON <code>{'{ motivazioni: [{ motivo, descrizione }] }'}</code> (anche un semplice elenco di stringhe).</p>
      <input ref={input} type="file" hidden accept="application/json,.json" onChange={(e) => { carica(e.target.files[0]); e.target.value = ''; }} />
      <button className="btn" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Carico…' : 'Carica file JSON'}</button>
      <ul className="voci" style={{ marginTop: '1rem' }}>
        {voci.map((v) => (
          <li key={v.id}><span className="nome"><strong>{v.nome}</strong>{v.testo && <> — <span className="muted small">{v.testo}</span></>}</span></li>
        ))}
      </ul>
      {voci.length === 0 && <p className="muted small">Nessuna motivazione caricata.</p>}
    </section>
  );
}
