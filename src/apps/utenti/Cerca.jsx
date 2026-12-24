import { useState } from 'react';
import { Field, Stato } from '@shared/ui.jsx';
import { MiaCard, useMie } from './mie.jsx';

// Ricerca nelle proprie segnalazioni: per testo (titolo/descrizione) e per data.
export function Cerca({ onOpen }) {
  const { lista, loading, error } = useMie();
  const [testo, setTesto] = useState('');
  const [da, setDa] = useState('');
  const [a, setA] = useState('');

  const t = testo.trim().toLowerCase();
  const risultati = lista.filter((c) => {
    if (t && !(`${c.titolo} ${c.testo}`.toLowerCase().includes(t))) return false;
    const ms = c.createdAt?.toMillis?.() ?? 0;
    if (da && ms < new Date(da).getTime()) return false;
    if (a && ms > new Date(a).getTime() + 86400000) return false;
    return true;
  });

  return (
    <>
      <div className="card">
        <Field label="Testo (titolo o descrizione)"><input value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="cerca…" /></Field>
        <div className="grid2">
          <Field label="Dal"><input type="date" value={da} onChange={(e) => setDa(e.target.value)} /></Field>
          <Field label="Al"><input type="date" value={a} onChange={(e) => setA(e.target.value)} /></Field>
        </div>
      </div>
      <Stato loading={loading} error={error} vuoto={!risultati.length}>Nessun risultato.</Stato>
      {risultati.map((c) => <MiaCard key={c.id} c={c} onOpen={onOpen} />)}
    </>
  );
}
