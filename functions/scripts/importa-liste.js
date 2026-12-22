// Carica regioni, province e comuni d'Italia nella collezione `liste`.
//   node scripts/importa-liste.js
// Dati: functions/data/italia.json (elenco ISTAT, aggiornato al 01/01/2020).
// Gli ID sono derivati dai codici ISTAT: rilanciarlo non crea doppioni e non tocca le zone.
// Credenziali: variabile GOOGLE_APPLICATION_CREDENTIALS.
const admin = require('firebase-admin');
const { regioni, province, comuni } = require('../data/italia.json');

admin.initializeApp();
const db = admin.firestore();

const voci = [
  ...Object.entries(regioni).map(([cod, nome]) => [`reg-${cod}`, { tipo: 'regione', nome, parentId: null }]),
  ...Object.entries(province).map(([cod, [nome, reg]]) => [`prov-${cod}`, { tipo: 'provincia', nome, parentId: `reg-${reg}` }]),
  ...comuni.map(([cod, nome, prov]) => [`com-${cod}`, { tipo: 'comune', nome, parentId: `prov-${prov}` }]),
];

(async () => {
  for (let i = 0; i < voci.length; i += 400) {
    const batch = db.batch();
    for (const [id, data] of voci.slice(i, i + 400)) batch.set(db.doc(`liste/${id}`), data);
    await batch.commit();
  }
  console.log(`Importate ${Object.keys(regioni).length} regioni, ${Object.keys(province).length} province, ${comuni.length} comuni.`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
