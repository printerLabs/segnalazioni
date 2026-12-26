import { collection, query, where } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useQuery } from '@shared/hooks.js';
import { Allegati, Stato } from '@shared/ui.jsx';
import { STAZIONE_NOME } from '@shared/branding.js';
import { dataIt } from '@shared/stati.js';
import { MapPin } from '@shared/icons.jsx';

// Comunicazioni per l'utente: interventi chiusi nel comune, avvisi broadcast
// della stazione (comune) e del responsabile (zona).
export function Comunicazioni() {
  const { profile } = useAuth();
  const comune = profile?.comune || '';
  const zona = profile?.zona || '';

  const chiusi = useQuery(() => (comune ? query(collection(db, 'comunicazioniComune'), where('comune', '==', comune)) : null), [comune]);
  const bComune = useQuery(() => (comune ? query(collection(db, 'broadcast'), where('ambito', '==', 'comune'), where('comune', '==', comune)) : null), [comune]);
  const bZona = useQuery(() => (zona ? query(collection(db, 'broadcast'), where('ambito', '==', 'zona'), where('zona', '==', zona)) : null), [zona]);

  const loading = chiusi.loading || bComune.loading || bZona.loading;
  const error = chiusi.error || bComune.error || bZona.error;

  const voci = [
    ...chiusi.docs.map((c) => ({ id: c.id, tipo: 'intervento', titolo: c.evento, testo: c.testo, nota: c.chiusaNota, fonte: STAZIONE_NOME, createdAt: c.createdAt })),
    ...bComune.docs.map((b) => ({ id: b.id, tipo: 'avviso', titolo: `Avviso ${STAZIONE_NOME}`, testo: b.testo, fonte: STAZIONE_NOME, createdAt: b.createdAt, allegati: b.allegati, coordinate: b.coordinate })),
    ...bZona.docs.map((b) => ({ id: b.id, tipo: 'avviso', titolo: 'Avviso del responsabile', testo: b.testo, fonte: b.autoreNome || 'Responsabile', createdAt: b.createdAt, allegati: b.allegati, coordinate: b.coordinate })),
  ].sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));

  return (
    <>
      <h2>Comunicazioni</h2>
      <p className="muted small">Avvisi e interventi conclusi nel tuo comune e nella tua zona.</p>
      <Stato loading={loading} error={error} vuoto={!voci.length}>Nessuna comunicazione.</Stato>
      {voci.map((v) => (
        <article key={v.id} className="card">
          <header className="card-head"><time>{dataIt(v.createdAt)}</time></header>
          <strong>{v.titolo}</strong>
          <p className="testo" style={{ margin: '.35rem 0 0' }}>{v.testo}</p>
          {v.coordinate && <div className="small"><MapPin size={13} /> <a href={`https://maps.google.com/?q=${v.coordinate.lat},${v.coordinate.lng}`} target="_blank" rel="noreferrer">{v.coordinate.lat}, {v.coordinate.lng}</a></div>}
          <Allegati items={v.allegati} />
          {v.nota && <p className="nota"><strong>{v.fonte}:</strong> {v.nota}</p>}
        </article>
      ))}
    </>
  );
}
