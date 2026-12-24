import { useAuth } from '@shared/auth.jsx';
import { attivaPush } from '@shared/push.js';
import { errore, toast } from '@shared/ui.jsx';
import { APP_NOME } from '@shared/branding.js';
import { Bell } from '@shared/icons.jsx';

export function Impostazioni() {
  const { user } = useAuth();
  const notifiche = async () => {
    try {
      const r = await attivaPush(user.uid, true);
      toast(r === 'granted' ? 'Notifiche attive.' : r === 'non-supportato' ? 'Notifiche non supportate su questo dispositivo.' : 'Permesso notifiche negato.');
    } catch (err) { errore(err); }
  };
  return (
    <>
      <h2>Impostazioni</h2>
      <div className="card">
        <button className="btn ghost" onClick={notifiche}><Bell size={16} /> Attiva notifiche</button>
      </div>
      <p className="muted small">{APP_NOME} · versione {__APP__.version} (build {__APP__.built || '—'})</p>
      <p className="muted small">Per uscire o cambiare telefono, contatta il tuo responsabile.</p>
    </>
  );
}
