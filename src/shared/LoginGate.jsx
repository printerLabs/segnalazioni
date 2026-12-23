import { useEffect, useRef, useState } from 'react';
import {
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { useAuth } from './auth.jsx';
import { GeoSelects } from './Geo.jsx';
import { AppFooter, AppHeader, Field, errore, toast } from './ui.jsx';
import { GEO_VUOTO, RUOLI } from './stati.js';

const MSG = {
  'auth/invalid-credential': 'Email o password errati.',
  'auth/user-disabled': 'Utenza disabilitata.',
  'auth/too-many-requests': 'Troppi tentativi. Riprova tra qualche minuto.',
  'auth/invalid-phone-number': 'Numero di telefono non valido.',
  'auth/missing-phone-number': 'Inserisci il numero di telefono.',
  'auth/invalid-verification-code': 'Codice errato.',
  'auth/code-expired': 'Codice scaduto. Richiedine uno nuovo.',
  'auth/quota-exceeded': 'Limite di SMS raggiunto. Riprova più tardi.',
  'auth/captcha-check-failed': 'Verifica di sicurezza fallita. Ricarica la pagina.',
};
const authErr = (e) => toast(MSG[e.code] || e.message);

// -------------------------------------------------------- staff: email + password
function LoginEmail() {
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
    </form>
  );
}

// -------------------------------------------------------- utenti: telefono + SMS
// Porta un numero al formato E.164 (+39…). Default Italia se manca il prefisso.
function normalizzaNumero(n) {
  let s = n.replace(/[\s.\-()]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  if (!s.startsWith('+')) s = `+39${s}`;
  return s;
}

export function LoginTelefono({ numeroIniziale = '' }) {
  const [fase, setFase] = useState('numero'); // numero | codice
  const [numero, setNumero] = useState(numeroIniziale);
  const [codice, setCodice] = useState('');
  const [conferma, setConferma] = useState(null);
  const [busy, setBusy] = useState(false);
  const recaptchaRef = useRef(null);
  const verifier = useRef(null);

  // reCAPTCHA invisibile: Firebase lo richiede per le chiamate phone auth dal web.
  // Si svuota il contenitore e si ricrea a ogni tentativo, per evitare
  // "reCAPTCHA has already been rendered in this element" ai tentativi successivi.
  const nuovoVerifier = () => {
    try { verifier.current?.clear(); } catch { /* vuoto */ }
    if (recaptchaRef.current) recaptchaRef.current.innerHTML = '';
    verifier.current = new RecaptchaVerifier(auth, recaptchaRef.current, { size: 'invisible' });
    return verifier.current;
  };

  useEffect(() => () => {
    try { verifier.current?.clear(); } catch { /* vuoto */ }
  }, []);

  const invia = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await signInWithPhoneNumber(auth, normalizzaNumero(numero), nuovoVerifier());
      setConferma(res);
      setFase('codice');
      toast('Codice inviato via SMS.');
    } catch (err) {
      authErr(err);
    }
    setBusy(false);
  };

  const confermaCodice = async (code) => {
    setBusy(true);
    try {
      await conferma.confirm(code.trim()); // onAuthStateChanged fa il resto
    } catch (err) {
      authErr(err);
    }
    setBusy(false);
  };
  const verifica = (e) => {
    e.preventDefault();
    confermaCodice(codice);
  };

  // Lettura automatica del codice dall'SMS su Android Chrome (WebOTP). Best-effort:
  // dove non è supportato o il formato SMS non combacia, resta l'inserimento manuale.
  useEffect(() => {
    if (fase !== 'codice' || !conferma || !('OTPCredential' in window)) return undefined;
    const ac = new AbortController();
    navigator.credentials
      .get({ otp: { transport: ['sms'] }, signal: ac.signal })
      .then((o) => {
        if (o?.code) {
          setCodice(o.code);
          confermaCodice(o.code);
        }
      })
      .catch(() => {});
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, conferma]);

  const indietro = () => {
    setFase('numero');
    setCodice('');
    setConferma(null);
  };

  return (
    <>
      {fase === 'numero' ? (
        <form className="auth card" onSubmit={invia}>
          <h2>{__APP__.name}</h2>
          <Field label="Numero di cellulare">
            <input type="tel" required autoComplete="tel" placeholder="es. 347 1234567" value={numero} onChange={(e) => setNumero(e.target.value)} />
          </Field>
          <p className="muted small">Riceverai un codice via SMS.</p>
          <button className="btn" disabled={busy}>{busy ? 'Invio…' : 'Invia codice'}</button>
        </form>
      ) : (
        <form className="auth card" onSubmit={verifica}>
          <h2>Codice di verifica</h2>
          <p className="muted small">Inviato a {normalizzaNumero(numero)}.</p>
          <Field label="Codice ricevuto via SMS">
            <input type="text" inputMode="numeric" autoComplete="one-time-code" required value={codice} onChange={(e) => setCodice(e.target.value)} />
          </Field>
          <button className="btn" disabled={busy}>{busy ? 'Verifica…' : 'Accedi'}</button>
          <button type="button" className="link" onClick={indietro}>Cambia numero</button>
        </form>
      )}
      <div ref={recaptchaRef} />
    </>
  );
}

// Primo accesso via SMS: l'account esiste già, mancano i dati anagrafici e la zona.
function CompletaProfilo() {
  const { user } = useAuth();
  const [f, setF] = useState({ nome: '', cognome: '', eta: '' });
  const [geo, setGeo] = useState(GEO_VUOTO);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await setDoc(doc(db, 'users', user.uid), {
        telefono: user.phoneNumber || '',
        nome: f.nome.trim(),
        cognome: f.cognome.trim(),
        eta: Number(f.eta),
        ...geo,
        role: 'utente',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <form className="auth card" onSubmit={submit}>
      <h2>Completa il profilo</h2>
      <p className="muted small">Telefono: {user.phoneNumber}</p>
      <div className="grid2">
        <Field label="Nome"><input required value={f.nome} onChange={set('nome')} /></Field>
        <Field label="Cognome"><input required value={f.cognome} onChange={set('cognome')} /></Field>
        <Field label="Età"><input type="number" min="1" max="120" required value={f.eta} onChange={set('eta')} /></Field>
      </div>
      <GeoSelects value={geo} onChange={setGeo} required />
      <button className="btn" disabled={busy}>Salva e continua</button>
      <button type="button" className="link" onClick={() => signOut(auth)}>Esci</button>
    </form>
  );
}

function AccessoNegato({ role }) {
  return (
    <div className="auth card">
      <h2>Accesso negato</h2>
      <p>Questa utenza ({RUOLI[role] || role}) non può usare questa applicazione.</p>
      <button className="btn" onClick={() => signOut(auth).catch(errore)}>Esci</button>
    </div>
  );
}

// phone: app utenti (login via SMS). Altrimenti login email per lo staff.
export function LoginGate({ roles, phone = false, children }) {
  const { loading, user, role, profile } = useAuth();

  let schermata = null;
  if (loading) schermata = <p className="muted">Caricamento…</p>;
  else if (!user) schermata = phone ? <LoginTelefono /> : <LoginEmail />;
  else if (phone && !profile) schermata = <CompletaProfilo />;
  else if (!roles.includes(role)) schermata = <AccessoNegato role={role} />;
  else return children;

  return (
    <div className="gate">
      <AppHeader />
      <div className="center">{schermata}</div>
      <AppFooter />
    </div>
  );
}
