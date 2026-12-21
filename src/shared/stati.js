// Stato lato responsabile (visibile solo all'autore e allo staff).
export const STATI_RESP = {
  inviato: 'Inviato',
  visto: 'Visto',
  trasmesso: 'Trasmesso',
  rifiutato: 'Rifiutato',
};

// Stato lato stazione operativa.
export const STATI_STAZ = {
  nuova: 'Nuova',
  presa_in_carico: 'Presa in carico',
  chiusa: 'Chiusa',
};

export const RUOLI = {
  utente: 'Utente',
  responsabile: 'Responsabile',
  stazione: 'Stazione operativa',
  admin: 'Super admin',
};

export const GEO_VUOTO = {
  regione: '', regioneNome: '',
  provincia: '', provinciaNome: '',
  comune: '', comuneNome: '',
  zona: '', zonaNome: '',
};

export const geoDi = (o = {}) =>
  Object.fromEntries(Object.keys(GEO_VUOTO).map((k) => [k, o?.[k] || '']));

export const luogo = (o = {}) =>
  [o.zonaNome, o.comuneNome, o.provinciaNome, o.regioneNome].filter(Boolean).join(', ');

export const dataIt = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  if (!d) return '…';
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
};

export const perData = (a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now());
