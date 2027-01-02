import { probabileDisinstallazione } from './stati.js';

// Conteggi utenti: registrati (totale), attivi (autorizzati e non inattivi), inattivi (il resto).
export function contaUtenti(docs = []) {
  const reg = docs.length;
  const attivi = docs.filter((u) => u.completato && !probabileDisinstallazione(u)).length;
  return { reg, attivi, inattivi: reg - attivi };
}

// Riga di riepilogo a inizio pagina: Registrati · Attivi · Inattivi.
export function StatUtenti({ docs }) {
  const { reg, attivi, inattivi } = contaUtenti(docs);
  return (
    <div className="stat-utenti">
      <span className="su-box"><b>{reg}</b><small>Registrati</small></span>
      <span className="su-box su-ok"><b>{attivi}</b><small>Attivi</small></span>
      <span className="su-box su-ko"><b>{inattivi}</b><small>Inattivi</small></span>
    </div>
  );
}
