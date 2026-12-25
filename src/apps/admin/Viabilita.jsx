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

// Tipo di via (via, corso, piazza, statale…): caricato da file JSON { viabilita: [...] }
// o elenco di stringhe.
export function Viabilita() {
  const { voci } = useLista('viabilita', null);
  const [busy, setBusy] = useState(false);
  const input = useRef();

  const carica = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const dati = JSON.parse(await file.text());
      const arr = Array.isArray(dati) ? dati : dati.viabilita;
      if (!Array.isArray(arr)) throw new Error('Formato non valido: atteso { viabilita: [...] }.');
      if (!window.confirm(`Caricare ${arr.length} tipi? Quelli attuali verranno sostituiti.`)) { setBusy(false); return; }
      await svuota('viabilita');
      let n = 0;
      for (const r of arr) {
        const nome = String(typeof r === 'string' ? r : (r.tipo || r.nome || '')).trim();
        if (nome) { await addDoc(liste, { tipo: 'viabilita', nome, testo: '', parentId: null }); n++; }
      }
      toast(`${n} tipi caricati.`);
    } catch (err) { errore(err); }
    setBusy(false);
  };

  return (
    <section className="card" style={{ maxWidth: 640 }}>
      <h2>Tipo via</h2>
      <p className="muted small">Carica un file JSON <code>{'{ viabilita: ["via", "corso", "piazza", "statale"] }'}</code>.</p>
      <input ref={input} type="file" hidden accept="application/json,.json" onChange={(e) => { carica(e.target.files[0]); e.target.value = ''; }} />
      <button className="btn" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Carico…' : 'Carica file JSON'}</button>
      <ul className="voci" style={{ marginTop: '1rem' }}>
        {voci.map((v) => (<li key={v.id}><span className="nome"><strong>{v.nome}</strong></span></li>))}
      </ul>
      {voci.length === 0 && <p className="muted small">Nessun tipo caricato.</p>}
    </section>
  );
}
