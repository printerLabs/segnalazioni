import { useState } from 'react';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { useAuth } from './auth.jsx';
import { GeoSelects } from './Geo.jsx';
import { Field, errore, toast } from './ui.jsx';
import { GEO_VUOTO, RUOLI } from './stati.js';

const MSG = {
  'auth/invalid-credential': 'Email o password errati.',
  'auth/email-already-in-use': 'Email già registrata.',
  'auth/weak-password': 'Password troppo corta (minimo 6 caratteri).',
  'auth/user-disabled': 'Utenza disabilitata.',
};
const authErr = (e) => toast(MSG[e.code] || e.message);

function Login({ allowRegister, onRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      authErr(err);
    }
    setBusy(false);
  };
  const reset = async () => {
    if (!email.trim()) return toast('Scrivi la tua email, poi premi di nuovo.');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      toast('Email di recupero inviata.');
    } catch (err) {
      authErr(err);
    }
  };

  return (
    <form className="auth card" onSubmit={submit}>
      <h2>{__APP__.name}</h2>
      <Field label="Email"><input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password"><input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <button className="btn" disabled={busy}>Accedi</button>
      <button type="button" className="link" onClick={reset}>Password dimenticata?</button>
      {allowRegister && <button type="button" className="link" onClick={onRegister}>Non hai un account? Registrati</button>}
    </form>
  );
}

function Registrazione({ onBack }) {
  const [f, setF] = useState({ email: '', password: '', nome: '', cognome: '', eta: '', telefono: '' });
  const [geo, setGeo] = useState(GEO_VUOTO);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user } = await createUserWithEmailAndPassword(auth, f.email.trim(), f.password);
      await setDoc(doc(db, 'users', user.uid), {
        email: user.email,
        nome: f.nome.trim(),
        cognome: f.cognome.trim(),
        eta: Number(f.eta),
        telefono: f.telefono.trim(),
        ...geo,
        role: 'utente',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      authErr(err);
    }
    setBusy(false);
  };

  return (
    <form className="auth card" onSubmit={submit}>
      <h2>Registrazione</h2>
      <div className="grid2">
        <Field label="Nome"><input required value={f.nome} onChange={set('nome')} /></Field>
        <Field label="Cognome"><input required value={f.cognome} onChange={set('cognome')} /></Field>
        <Field label="Età"><input type="number" min="1" max="120" required value={f.eta} onChange={set('eta')} /></Field>
        <Field label="Telefono"><input type="tel" required value={f.telefono} onChange={set('telefono')} /></Field>
      </div>
      <GeoSelects value={geo} onChange={setGeo} required />
      <Field label="Email"><input type="email" required autoComplete="username" value={f.email} onChange={set('email')} /></Field>
      <Field label="Password"><input type="password" required minLength={6} autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
      <button className="btn" disabled={busy}>Registrati</button>
      <button type="button" className="link" onClick={onBack}>Hai già un account? Accedi</button>
    </form>
  );
}

// Mostra il contenuto solo a chi ha uno dei ruoli ammessi per questa app.
export function LoginGate({ roles, allowRegister = false, children }) {
  const { loading, user, role } = useAuth();
  const [reg, setReg] = useState(false);

  if (loading) return <div className="center muted">Caricamento…</div>;
  if (!user) {
    return (
      <div className="center">
        {reg && allowRegister ? <Registrazione onBack={() => setReg(false)} /> : <Login allowRegister={allowRegister} onRegister={() => setReg(true)} />}
      </div>
    );
  }
  if (!roles.includes(role)) {
    return (
      <div className="center">
        <div className="auth card">
          <h2>Accesso negato</h2>
          <p>Questa utenza ({RUOLI[role] || role}) non può usare questa applicazione.</p>
          <button className="btn" onClick={() => signOut(auth).catch(errore)}>Esci</button>
        </div>
      </div>
    );
  }
  return children;
}
