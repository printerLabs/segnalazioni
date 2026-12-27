import { useAuth } from '@shared/auth.jsx';
import { APP_NOME } from '@shared/branding.js';
import { PermessiControlli } from '@shared/permessi.jsx';

export function Impostazioni() {
  const { user } = useAuth();
  return (
    <>
      <h2>Impostazioni</h2>
      <div className="card">
        <p className="small" style={{ marginTop: 0 }}><strong>Numero Autorizzato:</strong> {user?.phoneNumber || '—'}</p>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Autorizzazioni</h3>
        <p className="muted small">Attiva posizione e notifiche per usare tutte le funzioni dell’app.</p>
        <PermessiControlli />
      </div>
      <p className="muted small">{APP_NOME} · versione {__APP__.version} (build {__APP__.built || '—'})</p>
      <p className="muted small">Per uscire o cambiare telefono, contatta il tuo responsabile.</p>
    </>
  );
}
