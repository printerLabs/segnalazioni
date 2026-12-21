// Crea (o promuove) un super admin.
//   node scripts/crea-admin.js <email> [password]
// Senza password ne viene impostata una casuale alle nuove utenze: la si sceglie poi
// con "Password dimenticata?" nell'app admin.
// Credenziali: variabile GOOGLE_APPLICATION_CREDENTIALS (chiave dell'account di servizio).
const crypto = require('node:crypto');
const admin = require('firebase-admin');

const [email, password] = process.argv.slice(2);
if (!email) {
  console.error('Uso: node scripts/crea-admin.js <email> [password]');
  process.exit(1);
}

admin.initializeApp();

(async () => {
  let user;
  try {
    user = await admin.auth().getUserByEmail(email);
    if (password) await admin.auth().updateUser(user.uid, { password });
  } catch (e) {
    if (e.code !== 'auth/user-not-found') throw e;
    user = await admin.auth().createUser({ email, password: password || crypto.randomBytes(24).toString('base64url') });
  }
  await admin.auth().setCustomUserClaims(user.uid, { role: 'admin' });
  await admin.firestore().doc(`users/${user.uid}`).set(
    { email, nome: 'Super', cognome: 'Admin', role: 'admin', disabled: false, createdAt: admin.firestore.FieldValue.serverTimestamp() },
    { merge: true }
  );
  console.log(`Super admin pronto: ${user.uid}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
