import { collection, query, where } from 'firebase/firestore';
import { db } from './firebase.js';
import { useQuery } from './hooks.js';
import { Field } from './ui.jsx';

export const LIVELLI = [
  { tipo: 'regione', label: 'Regione', parent: null },
  { tipo: 'provincia', label: 'Provincia', parent: 'regione' },
  { tipo: 'comune', label: 'Comune', parent: 'provincia' },
  { tipo: 'zona', label: 'Zona', parent: 'comune' },
];

// Voci di una lista: collezione `liste`, documenti { tipo, nome, parentId }.
export function useLista(tipo, parentId, attiva = true) {
  const { docs, loading } = useQuery(
    () => (attiva ? query(collection(db, 'liste'), where('tipo', '==', tipo), where('parentId', '==', parentId)) : null),
    [tipo, parentId, attiva]
  );
  return { voci: [...docs].sort((a, b) => a.nome.localeCompare(b.nome, 'it')), loading };
}

function Livello({ liv, index, value, onChange, required }) {
  const parentId = liv.parent ? value[liv.parent] : null;
  const { voci } = useLista(liv.tipo, parentId || null, !liv.parent || !!parentId);

  const change = (id) => {
    const next = { ...value, [liv.tipo]: id, [`${liv.tipo}Nome`]: voci.find((v) => v.id === id)?.nome || '' };
    // Cambiando un livello si azzerano quelli sotto.
    for (const l of LIVELLI.slice(index + 1)) {
      next[l.tipo] = '';
      next[`${l.tipo}Nome`] = '';
    }
    onChange(next);
  };

  return (
    <Field label={liv.label}>
      <select value={value[liv.tipo] || ''} required={required} disabled={!!liv.parent && !parentId} onChange={(e) => change(e.target.value)}>
        <option value="">— seleziona —</option>
        {voci.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
      </select>
    </Field>
  );
}

// Quattro select a cascata: regione > provincia > comune > zona.
export function GeoSelects({ value, onChange, required }) {
  return (
    <div className="grid2">
      {LIVELLI.map((liv, i) => <Livello key={liv.tipo} liv={liv} index={i} value={value} onChange={onChange} required={required} />)}
    </div>
  );
}
