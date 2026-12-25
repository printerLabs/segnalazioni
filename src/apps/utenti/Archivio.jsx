import { Stato } from '@shared/ui.jsx';
import { MiaCard, useMie, useArchivio } from './mie.jsx';

// Segnalazioni archiviate dall'utente (spostate qui dalla Home).
export function Archivio() {
  const { lista, loading, error } = useMie();
  const arch = useArchivio();
  const items = lista.filter((c) => arch.has(c.id));
  return (
    <>
      <h2>Archivio</h2>
      <Stato loading={loading} error={error} vuoto={!items.length}>Nessuna segnalazione archiviata.</Stato>
      {items.map((c) => <MiaCard key={c.id} c={c} archiviato />)}
    </>
  );
}
