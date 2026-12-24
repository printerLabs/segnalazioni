import { Stato } from '@shared/ui.jsx';
import { MiaCard, useMie } from './mie.jsx';

export function Home({ onOpen, onNuova }) {
  const { lista, loading, error } = useMie();
  return (
    <>
      <button className="btn" style={{ width: '100%', marginBottom: '.75rem' }} onClick={onNuova}>+ Nuova segnalazione</button>
      <h3 style={{ marginTop: '.5rem' }}>Le mie segnalazioni</h3>
      <Stato loading={loading} error={error} vuoto={!lista.length}>Non hai ancora inviato segnalazioni.</Stato>
      {lista.map((c) => <MiaCard key={c.id} c={c} onOpen={onOpen} />)}
    </>
  );
}
