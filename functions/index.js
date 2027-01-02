const { onDocumentWritten, onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');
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
async function push(userDocs, title, body, link = '/?n=avvisi') {
  const voci = [];
  for (const d of userDocs) {
    if (!d.exists || d.get('disabled')) continue;
    for (const token of d.get('fcmTokens') || []) voci.push({ token, ref: d.ref });
  }
  for (let i = 0; i < voci.length; i += 500) {
    const gruppo = voci.slice(i, i + 500);
    const tit = String(title || 'Avviso');
    const msg = String(body || '');
    // Payload "notification": lo mostra il sistema (arriva anche ad app chiusa, iPhone inclusi).
    // Lo stile è in webpush.notification; il click apre l'app sul messaggio via fcmOptions.link.
    const res = await admin.messaging().sendEachForMulticast({
      tokens: gruppo.map((v) => v.token),
      notification: { title: tit, body: msg },
      data: { link, icon: '/icon.svg' },
      webpush: {
        headers: { Urgency: 'high', TTL: '86400' },
        notification: {
          title: tit, body: msg,
          icon: '/icon.svg', badge: '/badge.svg',
          vibrate: [180, 80, 180, 80, 240],
          requireInteraction: true, tag: link, renotify: true,
        },
        fcmOptions: { link },
      },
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

const avviso = (destUid, titolo, testo, comId) =>
  db.collection('avvisi').add({
    destUid, titolo, testo: testo || '', comId: comId || null,
    letto: false, createdAt: FieldValue.serverTimestamp(),
  });

// Numero sequenziale del messaggio, per utente, a partire da 1.
async function numeroMessaggio(uid) {
  const uRef = db.doc(`users/${uid}`);
  return db.runTransaction(async (tx) => {
    const uSnap = await tx.get(uRef);
    const numero = ((uSnap.exists && uSnap.get('seqMsg')) || 0) + 1;
    tx.set(uRef, { seqMsg: numero }, { merge: true });
    return numero;
  });
}

// A ogni modifica di una segnalazione: notifiche/avvisi + copia pubblica al comune alla chiusura.
exports.onComunicazione = onDocumentWritten('comunicazioni/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const id = event.params.id;
  const pubRef = db.doc(`comunicazioniComune/${id}`);
  if (!after) return pubRef.delete();

  const autore = async () => db.doc(`users/${after.uid}`).get();
  const lavori = [];

  // Nuova segnalazione -> numero sequenziale per utente + responsabili della stessa zona.
  if (!before) {
    if (after.numero == null) {
      const numero = await numeroMessaggio(after.uid);
      lavori.push(db.doc(`comunicazioni/${id}`).update({ numero }));
    }
    const resp = (await utentiConRuolo('responsabile')).filter((d) => d.get('zona') === after.zona);
    lavori.push(push(resp, 'Nuova segnalazione', breve(after.evento)));
  }

  // Trasmessa alla stazione operativa.
  if (after.trasmessaSipol && !(before && before.trasmessaSipol)) {
    lavori.push(push(await utentiConRuolo('stazione'), 'Nuova segnalazione da gestire', breve(after.evento)));
  }

  // Cambio di stato di lavorazione -> avviso + push all'autore.
  if (before && before.stato !== after.stato) {
    const a = await autore();
    if (after.stato === 'in_lavorazione') {
      lavori.push(avviso(after.uid, 'Segnalazione accettata', 'Il responsabile ha accettato la tua segnalazione.', id));
      lavori.push(push([a], 'Segnalazione accettata', breve(after.evento), `/?n=com&c=${id}`));
    } else if (after.stato === 'rifiutato') {
      lavori.push(avviso(after.uid, 'Segnalazione rifiutata', after.motivoRifiuto, id));
      lavori.push(push([a], 'Segnalazione rifiutata', breve(after.motivoRifiuto), `/?n=com&c=${id}`));
    } else if (after.stato === 'chiuso') {
      lavori.push(avviso(after.uid, 'Segnalazione chiusa', after.chiusaNota, id));
      lavori.push(push([a], 'Segnalazione chiusa', breve(after.chiusaNota), `/?n=com&c=${id}`));
    }
  }

  // Presa in carico dalla stazione -> avviso all'autore.
  if (after.presaSipol && !(before && before.presaSipol)) {
    const a = await autore();
    lavori.push(avviso(after.uid, 'Presa in carico', 'La stazione operativa ha preso in carico la tua segnalazione.', id));
    lavori.push(push([a], 'Presa in carico', breve(after.evento), `/?n=com&c=${id}`));
  }

  // Chiusura -> copia pubblica al comune (senza dati personali). Altrimenti nessuna copia.
  if (after.stato === 'chiuso') {
    lavori.push(pubRef.set({
      comune: after.comune || '',
      comuneNome: after.comuneNome || '',
      evento: after.evento || '',
      testo: after.testo || '',
      chiusaNota: after.chiusaNota || '',
      createdAt: after.updatedAt || FieldValue.serverTimestamp(),
    }));
  } else {
    lavori.push(pubRef.delete());
  }

  return Promise.all(lavori);
});

// Utente registrato (accesso effettuato + profilo completato) -> notifica al responsabile di zona.
exports.onUtente = onDocumentWritten('users/{uid}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after || after.role !== 'utente') return null;
  const eraRegistrato = !!(before && before.completato && before.deviceId);
  const oraRegistrato = !!(after.completato && after.deviceId);
  if (eraRegistrato || !oraRegistrato) return null;

  const nome = `${after.nome || ''} ${after.cognome || ''}`.trim() || 'Un utente';
  const lavori = [];

  // Notifica di benvenuto all'utente (testo gestito in admin: config/notifiche).
  const conf = (await db.doc('config/notifiche').get()).data() || {};
  const titoloBv = (conf.benvenutoTitolo || 'Benvenuto').trim();
  const testoBv = (conf.benvenuto || "Ciao {nome}, benvenuto su SIPOL.").trim()
    .split('{nome}').join(after.nome || '')
    .split('{app}').join('SIPOL');
  if (testoBv) {
    lavori.push(avviso(event.params.uid, titoloBv, testoBv));
    lavori.push(push([event.data.after], titoloBv, breve(testoBv)));
  }

  // Avviso ai responsabili della zona.
  const resp = (await utentiConRuolo('responsabile')).filter((d) => d.get('zona') === after.zona);
  for (const d of resp) lavori.push(avviso(d.id, 'Nuovo utente registrato', `${nome} si è registrato nella tua zona.`));
  if (resp.length) lavori.push(push(resp, 'Nuovo utente registrato', nome));

  return Promise.all(lavori);
});

// Nuovo messaggio in chat -> avviso/push alla controparte.
exports.onMessaggio = onDocumentCreated('comunicazioni/{id}/messaggi/{mid}', async (event) => {
  const m = event.data.data();
  const com = (await db.doc(`comunicazioni/${event.params.id}`).get()).data();
  if (!com) return null;

  // Segna l'ultimo messaggio sul documento: serve al pallino "non letto" lato staff.
  await db.doc(`comunicazioni/${event.params.id}`).set(
    { ultimoMsgAt: m.createdAt || FieldValue.serverTimestamp(), ultimoMsgDa: m.da || '' },
    { merge: true },
  );

  if (m.da === 'utente') {
    const dest = (await utentiConRuolo('responsabile')).filter((d) => d.get('zona') === com.zona);
    if (com.presaSipol) dest.push(...(await utentiConRuolo('stazione')));
    // Deep link staff: apre la segnalazione (in Archivio se chiusa, altrimenti nella lista).
    return push(dest, 'Nuovo messaggio', breve(m.testo), `/?n=task&c=${event.params.id}`);
  }
  const a = await db.doc(`users/${com.uid}`).get();
  await avviso(com.uid, 'Nuovo messaggio', breve(m.testo), event.params.id);
  return push([a], 'Nuovo messaggio', breve(m.testo), `/?n=com&c=${event.params.id}`);
});

// Messaggio broadcast: notifica a tutti gli utenti della zona (responsabile) o del comune (stazione).
exports.onBroadcast = onDocumentCreated('broadcast/{id}', async (event) => {
  const b = event.data.data();
  const bid = event.params.id;
  let q = db.collection('users').where('role', '==', 'utente');
  q = b.ambito === 'zona' ? q.where('zona', '==', b.zona) : q.where('comune', '==', b.comune);
  const docs = (await q.get()).docs;
  const title = b.ambito === 'zona' ? 'Avviso dal responsabile' : 'Avviso SIPOL';

  // Avviso persistente per ogni destinatario: compare negli "Avvisi cittadini" con pallino non letto.
  let batch = db.batch();
  let pending = 0;
  for (const d of docs) {
    batch.set(db.collection('avvisi').doc(), {
      destUid: d.id, titolo: title, testo: b.testo || '',
      broadcast: true, ambito: b.ambito || '', broadcastId: bid,
      autoreNome: b.autoreNome || '', comId: null,
      allegati: b.allegati || [], coordinate: b.coordinate || null,
      letto: false, createdAt: FieldValue.serverTimestamp(),
    });
    if (++pending === 400) { await batch.commit(); batch = db.batch(); pending = 0; }
  }
  if (pending > 0) await batch.commit();

  // Contatori mostrati allo staff: destinatari e (in seguito) visualizzazioni.
  await event.data.ref.set({ inviati: docs.length, visti: 0 }, { merge: true });

  // Deep link: apre la pagina Avvisi cittadini e mostra il popup "Avviso Comunale Importante!!".
  return push(docs, title, breve(b.testo), `/?n=avvisicitt&b=${bid}`);
});

// Quando un destinatario apre un avviso broadcast (letto: false -> true), aggiorna il contatore "visti".
exports.onAvvisoLetto = onDocumentUpdated('avvisi/{id}', async (event) => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  if (!after || !after.broadcast || !after.broadcastId) return null;
  if (before.letto || !after.letto) return null;
  return db.doc(`broadcast/${after.broadcastId}`).set({ visti: FieldValue.increment(1) }, { merge: true });
});

// ---------------------------------------------------------------- utenze

function profiloPulito(p = {}) {
  const out = {
    nome: String(p.nome || '').trim(),
    cognome: String(p.cognome || '').trim(),
    eta: p.eta === null || p.eta === undefined || p.eta === '' ? null : Number(p.eta),
    telefono: p.telefono ? normalizzaTel(p.telefono) : '',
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
  if (await telefonoInUso(profilo.telefono)) throw new HttpsError('already-exists', 'Questo numero di telefono è già associato a un\u2019altra utenza.');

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
  if (profilo && await telefonoInUso(profilo.telefono, uid)) throw new HttpsError('already-exists', 'Questo numero di telefono è già associato a un\u2019altra utenza.');

  const authUpd = {};
  if (email) authUpd.email = email;
  if (password) authUpd.password = password;
  if (typeof disabled === 'boolean') authUpd.disabled = disabled;
  // Per gli utenti il numero è l'identità di accesso: tienilo allineato anche su Auth.
  if (nuovoRuolo === 'utente' && profilo && profilo.telefono && telValido(profilo.telefono) && profilo.telefono !== attuale.telefono) {
    authUpd.phoneNumber = profilo.telefono;
  }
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

// Un numero di telefono deve essere unico fra tutte le utenze (utenti, coordinatori, responsabili polizia).
async function telefonoInUso(telefono, escludiUid) {
  if (!telefono) return false;
  const snap = await db.collection('users').where('telefono', '==', telefono).get();
  return snap.docs.some((d) => d.id !== escludiUid);
}

// Trova l'utente (ruolo 'utente') dato un numero normalizzato, tollerando formati diversi.
async function trovaUtentePerTelefono(telefono) {
  const utente = (d) => (d.get('role') || 'utente') === 'utente';
  // 1. match esatto sul campo telefono.
  const snap = await db.collection('users').where('telefono', '==', telefono).get();
  const esatto = snap.docs.find((d) => utente(d) && !d.get('disabled')) || snap.docs.find(utente);
  if (esatto) return esatto.ref;
  // 2. tramite il numero su Firebase Auth.
  try {
    const au = await admin.auth().getUserByPhoneNumber(telefono);
    const d = await db.doc(`users/${au.uid}`).get();
    if (d.exists && utente(d)) return d.ref;
  } catch { /* nessun utente Auth con questo numero */ }
  // 3. scansione: telefono memorizzato in un formato non normalizzato.
  const tutti = await db.collection('users').where('role', '==', 'utente').get();
  const d = tutti.docs.find((x) => normalizzaTel(x.get('telefono')) === telefono);
  return d ? d.ref : null;
}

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
  const etaNum = Number(req.data?.eta);
  const eta = Number.isFinite(etaNum) && etaNum > 0 && etaNum <= 120 ? etaNum : null;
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
  if (esiste || await telefonoInUso(telefono)) throw new HttpsError('already-exists', 'Questo numero è già registrato.');

  // Luogo protetto opzionale (via/numero + comune e coordinate geocodificate dal client).
  const lp = req.data?.luogoProtetto;
  let luogoProtetto;
  if (lp && typeof lp === 'object' && String(lp.via || '').trim()) {
    const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
    luogoProtetto = {
      via: String(lp.via).trim(),
      numero: String(lp.numero || '').trim(),
      comune: String(lp.comune || geo.comuneNome || '').trim(),
      lat: num(lp.lat), lng: num(lp.lng),
      at: FieldValue.serverTimestamp(),
    };
  }

  const user = await admin.auth().createUser({ phoneNumber: telefono, displayName: `${nome} ${cognome}`.trim() });
  await db.doc(`users/${user.uid}`).set({
    nome, cognome, telefono,
    ...geo,
    eta,
    avatar: '',
    role: 'utente',
    disabled: false,
    completato: false,
    deviceId: '', // legato al primo dispositivo che accede
    ...(luogoProtetto ? { luogoProtetto } : {}),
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
  // Trova l'utente in modo robusto: il numero su Auth o nel profilo può essere
  // memorizzato in un formato diverso (spazi, senza +39, modificato da admin).
  const ref = await trovaUtentePerTelefono(telefono);
  if (!ref) throw new HttpsError('not-found', 'Numero non registrato. Contatta il responsabile.');
  const prof = (await ref.get()).data();
  if (prof.disabled) throw new HttpsError('permission-denied', 'Utenza disabilitata.');
  if (prof.deviceId && prof.deviceId !== deviceId) {
    throw new HttpsError('permission-denied', 'Numero già in uso su un altro dispositivo. Contatta il responsabile.');
  }
  // Riallinea il numero sull'account Auth e normalizza il profilo.
  try {
    const au = await admin.auth().getUser(ref.id);
    if (au.phoneNumber !== telefono) await admin.auth().updateUser(ref.id, { phoneNumber: telefono });
  } catch { /* ignora: il token custom usa l'uid */ }
  const upd = {};
  if (prof.telefono !== telefono) upd.telefono = telefono;
  if (!prof.deviceId) upd.deviceId = deviceId; // primo accesso: lega il dispositivo
  if (Object.keys(upd).length) await ref.update(upd);
  const token = await admin.auth().createCustomToken(ref.id);
  return { token };
});

// Il responsabile della propria zona (o l'admin) modifica numero/nome di un utente e/o lo disconnette.
// Un cambio di numero o una disconnessione revoca le sessioni attive dell'utente.
exports.aggiornaUtenteResp = onCall(async (req) => {
  const chiamante = req.auth?.token.role;
  if (chiamante !== 'responsabile' && chiamante !== 'admin') {
    throw new HttpsError('permission-denied', 'Operazione non consentita.');
  }
  const { uid, nome, cognome, disconnetti, sblocca, elimina } = req.data || {};
  if (!uid) throw new HttpsError('invalid-argument', 'uid mancante.');
  const ref = db.doc(`users/${uid}`);
  const u = (await ref.get()).data();
  if (!u || u.role !== 'utente') throw new HttpsError('not-found', 'Utente inesistente.');
  if (chiamante === 'responsabile') {
    const resp = (await db.doc(`users/${req.auth.uid}`).get()).data() || {};
    if (resp.zona !== u.zona) throw new HttpsError('permission-denied', 'Utente non nella tua zona.');
  }

  // Cancellazione completa: elimina l'account Auth e il profilo.
  if (elimina) {
    try { await admin.auth().deleteUser(uid); } catch (e) { if (e.code !== 'auth/user-not-found') throw authErr(e); }
    await ref.delete();
    return { ok: true, eliminato: true };
  }

  const upd = {};
  const authUpd = {};
  if (nome !== undefined) upd.nome = String(nome).trim();
  if (cognome !== undefined) upd.cognome = String(cognome).trim();
  let nuovoTel;
  if (req.data.telefono !== undefined) {
    nuovoTel = normalizzaTel(req.data.telefono);
    if (!telValido(nuovoTel)) throw new HttpsError('invalid-argument', 'Numero di telefono non valido.');
    if (await telefonoInUso(nuovoTel, uid)) throw new HttpsError('already-exists', 'Questo numero di telefono è già associato a un\u2019altra utenza.');
    upd.telefono = nuovoTel;
    authUpd.phoneNumber = nuovoTel;
  }
  // Indirizzo del luogo protetto (via/numero + comune e coordinate geocodificate dal client).
  if (req.data.luogoProtetto !== undefined) {
    const lp = req.data.luogoProtetto;
    if (lp && typeof lp === 'object' && String(lp.via || '').trim()) {
      const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
      upd.luogoProtetto = {
        via: String(lp.via).trim(),
        numero: String(lp.numero || '').trim(),
        comune: String(lp.comune || u.comuneNome || '').trim(),
        lat: num(lp.lat), lng: num(lp.lng),
        at: FieldValue.serverTimestamp(),
      };
    }
  }
  // Sblocco dispositivo (cambio telefono) o cambio numero: libera il legame e disconnette l'utente.
  if (sblocca || nuovoTel) upd.deviceId = '';
  // Scollega / sblocca / cambio numero: marca la revoca per il logout immediato e lo stato "scollegato".
  if (disconnetti || sblocca || nuovoTel) upd.sessioneRevocataAt = FieldValue.serverTimestamp();
  try { if (Object.keys(authUpd).length) await admin.auth().updateUser(uid, authUpd); }
  catch (e) { throw authErr(e); }
  if (Object.keys(upd).length) await ref.set(upd, { merge: true });
  if (disconnetti || sblocca || nuovoTel) await admin.auth().revokeRefreshTokens(uid);
  return { ok: true };
});

// Segna una segnalazione come "vista" dal ruolo che chiama (per il pallino non letto).
exports.segnaVisto = onCall(async (req) => {
  const role = req.auth?.token.role;
  const comId = String(req.data?.comId || '');
  if (!comId) throw new HttpsError('invalid-argument', 'comId mancante.');
  const key = role === 'responsabile' ? 'vistoZona' : role === 'stazione' ? 'vistoSipol' : role === 'utente' ? 'vistoUtente' : null;
  if (!key) throw new HttpsError('permission-denied', 'Operazione non consentita.');
  const ref = db.doc(`comunicazioni/${comId}`);
  const com = (await ref.get()).data();
  if (!com) throw new HttpsError('not-found', 'Segnalazione inesistente.');
  if (role === 'utente' && com.uid !== req.auth.uid) throw new HttpsError('permission-denied', 'Non autorizzato.');
  if (role === 'responsabile') {
    const resp = (await db.doc(`users/${req.auth.uid}`).get()).data() || {};
    if (resp.zona !== com.zona) throw new HttpsError('permission-denied', 'Segnalazione non nella tua zona.');
  }
  await ref.set({ [key]: FieldValue.serverTimestamp() }, { merge: true });
  return { ok: true };
});
