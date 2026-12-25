import { Stato } from '@shared/ui.jsx';
import { MiaCard, useMie, useArchivio } from './mie.jsx';

export function Home() {
  const { lista, loading, error } = useMie();
  const arch = useArchivio();
  const visibili = lista.filter((c) => !arch.has(c.id));
  return (
    <>
      <h3 style={{ marginTop: '.5rem' }}>Le mie segnalazioni</h3>
      <Stato loading={loading} error={error} vuoto={!visibili.length}>Non hai ancora inviato segnalazioni.</Stato>
      {visibili.map((c) => <MiaCard key={c.id} c={c} />)}
    </>
  );
}
