// Crea il primo super admin (da eseguire una sola volta, dal proprio computer).
//   cd functions
//   GOOGLE_APPLICATION_CREDENTIALS=/percorso/serviceAccount.json node scripts/crea-admin.js email password
const admin = require('firebase-admin');

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('Uso: node scripts/crea-admin.js <email> <password>');
  process.exit(1);
}

admin.initializeApp();

(async () => {
  let user;
  try {
    user = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(user.uid, { password });
  } catch {
    user = await admin.auth().createUser({ email, password });
  }
  await admin.auth().setCustomUserClaims(user.uid, { role: 'admin' });
  await admin.firestore().doc(`users/${user.uid}`).set(
    { email, nome: 'Super', cognome: 'Admin', role: 'admin', disabled: false, createdAt: admin.firestore.FieldValue.serverTimestamp() },
    { merge: true }
  );
  console.log(`Super admin pronto: ${email} (${user.uid})`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
