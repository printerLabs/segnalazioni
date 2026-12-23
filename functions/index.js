const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');

admin.initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

const db = admin.firestore();
const { FieldValue } = admin.firestore;

const RUOLI = ['utente', 'responsabile', 'stazione', 'admin'];
const GEO = ['regione', 'regioneNome', 'provincia', 'provinciaNome', 'comune', 'comuneNome', 'zona', 'zonaNome'];
const PUBBLICI = ['presa_in_carico', 'chiusa'];

// ---------------------------------------------------------------- push

// Invia una notifica a tutti i dispositivi registrati dagli utenti indicati (snapshot di `users`).
async function push(userDocs, title, body) {
  const voci = [];
  for (const d of userDocs) {
    if (!d.exists || d.get('disabled')) continue;
    for (const token of d.get('fcmTokens') || []) voci.push({ token, ref: d.ref });
  }
  for (let i = 0; i < voci.length; i += 500) {
    const gruppo = voci.slice(i, i + 500);
    const res = await admin.messaging().sendEachForMulticast({
      tokens: gruppo.map((v) => v.token),
      notification: { title, body },
      webpush: { notification: { icon: '/icon.svg' } },
    });
    // Rimuove i token non piu' validi (app disinstallata, permesso revocato).
    await Promise.all(res.responses.map((r, j) => {
      const code = r.error?.code || '';
      if (r.success || !/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code)) return null;
      return gruppo[j].ref.update({ fcmTokens: FieldValue.arrayRemove(gruppo[j].token) });
    }));
  }
}

const utentiConRuolo = async (role) => (await db.collection('users').where('role', '==', role).get()).docs;
const breve = (s = '') => (s.length > 120 ? `${s.slice(0, 117)}…` : s);

// ---------------------------------------------------------------- comunicazioni

// A ogni modifica di una comunicazione: notifiche push + copia pubblica senza dati personali.
exports.onComunicazione = onDocumentWritten('comunicazioni/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const pubRef = db.doc(`pubbliche/${event.params.id}`);

  if (!after) return pubRef.delete();

  const autore = () => db.doc(`users/${after.uid}`).get();
  const lavori = [];

  // Nuova comunicazione -> responsabili della stessa zona.
  if (!before) {
    const resp = (await utentiConRuolo('responsabile')).filter((d) => d.get('zona') === after.zona);
    lavori.push(push(resp, 'Nuova comunicazione da valutare', breve(after.testo)));
  }

  // Decisione del responsabile -> autore; se trasmessa -> stazione operativa.
  if (before && before.statoResponsabile !== after.statoResponsabile) {
    if (after.statoResponsabile === 'trasmesso') {
      lavori.push(push([await autore()], 'Comunicazione trasmessa', 'La tua comunicazione è stata trasmessa alla stazione operativa.'));
      lavori.push(push(await utentiConRuolo('stazione'), 'Nuova comunicazione', breve(after.testo)));
    } else if (after.statoResponsabile === 'rifiutato') {
      lavori.push(push([await autore()], 'Comunicazione rifiutata', breve(after.motivoRifiuto)));
    }
  }

  // Avanzamento della stazione operativa -> autore; presa in carico -> anche tutti gli altri utenti.
  if (before && before.statoStazione !== after.statoStazione && PUBBLICI.includes(after.statoStazione)) {
    const chiusa = after.statoStazione === 'chiusa';
    lavori.push(push(
      [await autore()],
      chiusa ? 'Comunicazione chiusa' : 'Comunicazione presa in carico',
      breve(after.notaStazione) || 'Aggiornamento dalla stazione operativa.'
    ));
    if (!chiusa) {
      const altri = (await utentiConRuolo('utente')).filter((d) => d.id !== after.uid);
      lavori.push(push(altri, 'Nuova comunicazione presa in carico', breve(after.testo)));
    }
  }

  // Copia pubblica: esiste solo dopo la presa in carico e non contiene l'autore.
  if (PUBBLICI.includes(after.statoStazione)) {
    const pub = {
      testo: after.testo,
      allegati: after.allegati || [],
      createdAt: after.createdAt,
      updatedAt: after.updatedAt || null,
      statoStazione: after.statoStazione,
      notaStazione: after.notaStazione || '',
    };
    for (const k of GEO) pub[k] = after[k] || '';
    lavori.push(pubRef.set(pub));
  } else {
    lavori.push(pubRef.delete());
  }

  return Promise.all(lavori);
});

// ---------------------------------------------------------------- utenze

function profiloPulito(p = {}) {
  const out = {
    nome: String(p.nome || '').trim(),
    cognome: String(p.cognome || '').trim(),
    eta: p.eta === null || p.eta === undefined || p.eta === '' ? null : Number(p.eta),
    telefono: String(p.telefono || '').trim(),
  };
  for (const k of GEO) out[k] = String(p[k] || '');
  return out;
}

// Il ruolo (e la zona del responsabile) stanno nei custom claims: le regole di sicurezza li leggono da li'.
const claims = (role, profilo) => (role === 'responsabile' ? { role, zona: profilo.zona } : { role });

function controlla(role, profilo) {
  if (!RUOLI.includes(role)) throw new HttpsError('invalid-argument', 'Ruolo non valido.');
  if (role === 'responsabile' && !profilo.zona) throw new HttpsError('invalid-argument', 'Il responsabile deve avere una zona.');
}

const authErr = (e) => {
  const map = {
    'auth/email-already-exists': 'Email già registrata.',
    'auth/invalid-password': 'Password non valida (minimo 6 caratteri).',
    'auth/invalid-email': 'Email non valida.',
    'auth/user-not-found': 'Utenza inesistente.',
  };
  return new HttpsError('invalid-argument', map[e.code] || e.message);
};

// Super admin: crea qualsiasi utenza. Stazione operativa: solo responsabili.
exports.creaUtenza = onCall(async (req) => {
  const chiamante = req.auth?.token.role;
  const { email, password, role } = req.data || {};
  const profilo = profiloPulito(req.data?.profilo);
  if (!(chiamante === 'admin' || (chiamante === 'stazione' && role === 'responsabile'))) {
    throw new HttpsError('permission-denied', 'Operazione non consentita.');
  }
  controlla(role, profilo);

  let user;
  try {
    user = await admin.auth().createUser({ email, password, displayName: `${profilo.nome} ${profilo.cognome}`.trim() });
  } catch (e) {
    throw authErr(e);
  }
  await admin.auth().setCustomUserClaims(user.uid, claims(role, profilo));
  await db.doc(`users/${user.uid}`).set({
    ...profilo,
    email: user.email,
    role,
    disabled: false,
    creatoDa: req.auth.uid,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { uid: user.uid };
});

// Solo super admin: modifica dati, ruolo, email, password, stato attivo/disabilitato.
exports.aggiornaUtenza = onCall(async (req) => {
  if (req.auth?.token.role !== 'admin') throw new HttpsError('permission-denied', 'Operazione non consentita.');
  const { uid, email, password, role, disabled } = req.data || {};
  if (!uid) throw new HttpsError('invalid-argument', 'uid mancante.');
  if (uid === req.auth.uid && (disabled || (role && role !== 'admin'))) {
    throw new HttpsError('failed-precondition', 'Non puoi disabilitare o declassare la tua utenza.');
  }

  const ref = db.doc(`users/${uid}`);
  const attuale = (await ref.get()).data() || {};
  const profilo = req.data.profilo ? profiloPulito(req.data.profilo) : null;
  const nuovoRuolo = role || attuale.role || 'utente';
  const finale = { ...attuale, ...(profilo || {}) };
  controlla(nuovoRuolo, finale);

  const authUpd = {};
  if (email) authUpd.email = email;
  if (password) authUpd.password = password;
  if (typeof disabled === 'boolean') authUpd.disabled = disabled;
  try {
    if (Object.keys(authUpd).length) await admin.auth().updateUser(uid, authUpd);
  } catch (e) {
    throw authErr(e);
  }
  await admin.auth().setCustomUserClaims(uid, claims(nuovoRuolo, finale));
  // Il token gia' emesso resta valido fino a un'ora: lo revochiamo se cambiano i permessi.
  if (disabled === true || nuovoRuolo !== (attuale.role || 'utente') || finale.zona !== attuale.zona) {
    await admin.auth().revokeRefreshTokens(uid);
  }

  const docUpd = { ...(profilo || {}), role: nuovoRuolo };
  if (email) docUpd.email = email;
  if (typeof disabled === 'boolean') docUpd.disabled = disabled;
  await ref.set(docUpd, { merge: true });
  return { ok: true };
});

// Solo super admin: elimina account e profilo.
exports.eliminaUtenza = onCall(async (req) => {
  if (req.auth?.token.role !== 'admin') throw new HttpsError('permission-denied', 'Operazione non consentita.');
  const { uid } = req.data || {};
  if (!uid) throw new HttpsError('invalid-argument', 'uid mancante.');
  if (uid === req.auth.uid) throw new HttpsError('failed-precondition', 'Non puoi eliminare la tua utenza.');
  try {
    await admin.auth().deleteUser(uid);
  } catch (e) {
    if (e.code !== 'auth/user-not-found') throw authErr(e);
  }
  await db.doc(`users/${uid}`).delete();
  return { ok: true };
});

// ---------------------------------------------------------------- utenti: registrazione dal responsabile + accesso per numero

function normalizzaTel(n) {
  let s = String(n || '').replace(/[\s.\-()]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  if (!s.startsWith('+')) s = `+39${s}`;
  return s;
}
const telValido = (t) => /^\+\d{8,15}$/.test(t);

// Il responsabile (o l'admin) registra un utente della propria rete: numero, nome, cognome.
// Regione/provincia/comune/zona vengono prese dal profilo del responsabile che registra.
exports.registraUtente = onCall(async (req) => {
  const chiamante = req.auth?.token.role;
  if (chiamante !== 'responsabile' && chiamante !== 'admin') {
    throw new HttpsError('permission-denied', 'Operazione non consentita.');
  }
  const telefono = normalizzaTel(req.data?.telefono);
  const nome = String(req.data?.nome || '').trim();
  const cognome = String(req.data?.cognome || '').trim();
  if (!nome || !cognome) throw new HttpsError('invalid-argument', 'Nome e cognome obbligatori.');
  if (!telValido(telefono)) throw new HttpsError('invalid-argument', 'Numero di telefono non valido.');

  const chiamanteDoc = (await db.doc(`users/${req.auth.uid}`).get()).data() || {};
  const geo = {};
  for (const k of GEO) geo[k] = chiamanteDoc[k] || '';
  if (chiamante === 'responsabile' && !geo.zona) {
    throw new HttpsError('failed-precondition', 'Non hai una zona assegnata: contatta la stazione operativa.');
  }

  let esiste = false;
  try { await admin.auth().getUserByPhoneNumber(telefono); esiste = true; }
  catch (e) { if (e.code !== 'auth/user-not-found') throw authErr(e); }
  if (esiste) throw new HttpsError('already-exists', 'Questo numero è già registrato.');

  const user = await admin.auth().createUser({ phoneNumber: telefono, displayName: `${nome} ${cognome}`.trim() });
  await db.doc(`users/${user.uid}`).set({
    nome, cognome, telefono,
    ...geo,
    eta: null,
    avatar: '',
    role: 'utente',
    disabled: false,
    completato: false,
    deviceId: '', // legato al primo dispositivo che accede
    creatoDa: req.auth.uid,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { uid: user.uid };
});

// Pubblica: accesso con il solo numero. Se registrato, restituisce un token di accesso.
// Blocco dispositivo: il primo telefono che accede rivendica l'account; gli altri sono rifiutati.
// NB: nessuna verifica SMS/password: la difesa è il legame con il primo dispositivo.
exports.accediConNumero = onCall(async (req) => {
  const telefono = normalizzaTel(req.data?.telefono);
  const deviceId = String(req.data?.deviceId || '').slice(0, 128);
  if (!telValido(telefono)) throw new HttpsError('invalid-argument', 'Numero di telefono non valido.');
  if (!deviceId) throw new HttpsError('invalid-argument', 'Dispositivo non identificato.');
  let user;
  try { user = await admin.auth().getUserByPhoneNumber(telefono); }
  catch { throw new HttpsError('not-found', 'Numero non registrato. Contatta il responsabile.'); }
  if (user.disabled) throw new HttpsError('permission-denied', 'Utenza disabilitata.');
  const ref = db.doc(`users/${user.uid}`);
  const prof = (await ref.get()).data();
  if (!prof || prof.role !== 'utente') throw new HttpsError('not-found', 'Numero non registrato. Contatta il responsabile.');
  if (prof.deviceId && prof.deviceId !== deviceId) {
    throw new HttpsError('permission-denied', 'Numero già in uso su un altro dispositivo. Contatta il responsabile.');
  }
  if (!prof.deviceId) await ref.update({ deviceId }); // primo accesso: lega il dispositivo
  const token = await admin.auth().createCustomToken(user.uid);
  return { token };
});

// Il responsabile della propria zona (o l'admin) modifica numero/nome di un utente e/o lo disconnette.
// Un cambio di numero o una disconnessione revoca le sessioni attive dell'utente.
exports.aggiornaUtenteResp = onCall(async (req) => {
  const chiamante = req.auth?.token.role;
  if (chiamante !== 'responsabile' && chiamante !== 'admin') {
    throw new HttpsError('permission-denied', 'Operazione non consentita.');
  }
  const { uid, nome, cognome, disconnetti, sblocca } = req.data || {};
  if (!uid) throw new HttpsError('invalid-argument', 'uid mancante.');
  const ref = db.doc(`users/${uid}`);
  const u = (await ref.get()).data();
  if (!u || u.role !== 'utente') throw new HttpsError('not-found', 'Utente inesistente.');
  if (chiamante === 'responsabile') {
    const resp = (await db.doc(`users/${req.auth.uid}`).get()).data() || {};
    if (resp.zona !== u.zona) throw new HttpsError('permission-denied', 'Utente non nella tua zona.');
  }

  const upd = {};
  const authUpd = {};
  if (nome !== undefined) upd.nome = String(nome).trim();
  if (cognome !== undefined) upd.cognome = String(cognome).trim();
  let nuovoTel;
  if (req.data.telefono !== undefined) {
    nuovoTel = normalizzaTel(req.data.telefono);
    if (!telValido(nuovoTel)) throw new HttpsError('invalid-argument', 'Numero di telefono non valido.');
    upd.telefono = nuovoTel;
    authUpd.phoneNumber = nuovoTel;
  }
  // Sblocco dispositivo (cambio telefono) o cambio numero: libera il legame e disconnette l'utente.
  if (sblocca || nuovoTel) upd.deviceId = '';
  try { if (Object.keys(authUpd).length) await admin.auth().updateUser(uid, authUpd); }
  catch (e) { throw authErr(e); }
  if (Object.keys(upd).length) await ref.set(upd, { merge: true });
  if (disconnetti || sblocca || nuovoTel) await admin.auth().revokeRefreshTokens(uid);
  return { ok: true };
});
