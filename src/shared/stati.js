// ---- Consegna (spunte automatiche, stile messaggistica) ----
export const CONSEGNA = {
  inviato: 'Inviato',
  recapitato: 'Recapitato',
  visualizzato: 'Visualizzato',
};
export const CONSEGNA_ORD = ['inviato', 'recapitato', 'visualizzato'];

// ---- Stato di lavorazione ----
export const STATO = {
  in_attesa: 'In attesa',
  in_lavorazione: 'In Lavorazione',
  rifiutato: 'Rifiutato',
  chiuso: 'Chiuso',
};

// Classe per lo sfondo della card in base allo stato.
export const CLASSE_STATO = {
  in_attesa: 'st-attesa',     // azzurro (inviata)
  in_lavorazione: 'st-lav',   // giallo
  rifiutato: 'st-rif',        // rosso chiaro
  chiuso: 'st-chiuso',        // verde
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

// "Area: Comune, Zona" (intestazione app responsabili).
export const area = (o = {}) => {
  const parti = [o.comuneNome, o.zonaNome || o.zona].filter(Boolean).join(', ');
  return parti ? `Area: ${parti}` : '';
};

// "Comune — Zona: X" per l'intestazione.
export const comuneZona = (o = {}) => {
  const c = o.comuneNome || '';
  const z = o.zonaNome ? `Zona: ${o.zonaNome}` : '';
  return [c, z].filter(Boolean).join(' · ');
};

export const dataIt = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  if (!d) return '…';
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
};

export const dataBreve = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  if (!d) return '…';
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
};

export const perData = (a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now());
export const perDataAsc = (a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0);

// ID pubblico breve dell'utente (derivato dall'uid).
export const idPubblico = (uid) => (uid || '').slice(0, 6).toUpperCase();

// Giorni dall'ultimo accesso (null se mai).
export const giorniDaAccesso = (u) => {
  const ms = u?.ultimoAccesso?.toMillis?.();
  return ms ? Math.floor((Date.now() - ms) / 86400000) : null;
};

// Probabile disinstallazione / utente inattivo: era attivo (ha effettuato accesso),
// non ha più token di notifica validi e non accede da oltre `giorni` (o mai).
export const probabileDisinstallazione = (u, giorni = 30) => {
  if (!u?.deviceId || !u?.completato) return false;
  const senzaToken = !(u.fcmTokens && u.fcmTokens.length);
  const g = giorniDaAccesso(u);
  const inattivo = g == null || g >= giorni;
  return senzaToken && inattivo;
};

// Etichetta identità scelta dall'utente: nome e cognome, nickname o ID.
export const etichettaIdentita = (u, uid) => {
  if (!u) return '';
  if (u.identita === 'nickname' && u.nickname) return u.nickname;
  if (u.identita === 'id') return `#${idPubblico(uid || u.uid)}`;
  const nc = `${u.nome || ''} ${u.cognome || ''}`.trim();
  return nc || `#${idPubblico(uid || u.uid)}`;
};
