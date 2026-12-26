import { Stato } from '@shared/ui.jsx';
import { AggiornaApp, AvvisoPermessi, InstallaBanner } from '@shared/permessi.jsx';
import { MiaCard, useMie, useArchivio } from './mie.jsx';

export function Home({ onApriPermessi }) {
  const { lista, loading, error } = useMie();
  const arch = useArchivio();
  const visibili = lista.filter((c) => !arch.has(c.id));
  return (
    <>
      <InstallaBanner />
      <AggiornaApp />
      <AvvisoPermessi onApri={onApriPermessi} />
      <h3 style={{ marginTop: '.5rem' }}>Le mie segnalazioni</h3>
      <Stato loading={loading} error={error} vuoto={!visibili.length}>Non hai ancora inviato segnalazioni.</Stato>
      {visibili.map((c) => <MiaCard key={c.id} c={c} />)}
    </>
  );
}
