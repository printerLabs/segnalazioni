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

// Eventi (con testo di descrizione standard): caricati da file JSON [{ evento, descrizione }].
export function Eventi() {
  const { voci } = useLista('evento', null);
  const [busy, setBusy] = useState(false);
  const input = useRef();

  const carica = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const dati = JSON.parse(await file.text());
      const arr = Array.isArray(dati) ? dati : dati.eventi;
      if (!Array.isArray(arr)) throw new Error('Formato non valido: atteso un elenco di { evento, descrizione }.');
      if (!window.confirm(`Caricare ${arr.length} eventi? Gli eventi attuali verranno sostituiti.`)) { setBusy(false); return; }
      await svuota('evento');
      for (const r of arr) {
        const nome = String(r.evento || r.nome || '').trim();
        if (nome) await addDoc(liste, { tipo: 'evento', nome, testo: String(r.descrizione || '').trim(), parentId: null });
      }
      toast(`${arr.length} eventi caricati.`);
    } catch (err) { errore(err); }
    setBusy(false);
  };

  return (
    <section className="card" style={{ maxWidth: 640 }}>
      <h2>Eventi</h2>
      <p className="muted small">Carica un file JSON con un elenco di oggetti <code>{'{ evento, descrizione }'}</code>.</p>
      <input ref={input} type="file" hidden accept="application/json,.json" onChange={(e) => { carica(e.target.files[0]); e.target.value = ''; }} />
      <button className="btn" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Carico…' : 'Carica file JSON'}</button>
      <ul className="voci" style={{ marginTop: '1rem' }}>
        {voci.map((v) => (
          <li key={v.id}><span className="nome"><strong>{v.nome}</strong> — <span className="muted small">{v.testo}</span></span></li>
        ))}
      </ul>
      {voci.length === 0 && <p className="muted small">Nessun evento caricato.</p>}
    </section>
  );
}
