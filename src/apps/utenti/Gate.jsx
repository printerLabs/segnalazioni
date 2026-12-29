import { useEffect, useState } from 'react';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { auth, callFn } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { deviceId } from '@shared/device.js';
import { AppFooter, Field, errore } from '@shared/ui.jsx';
import { ShieldCheck } from '@shared/icons.jsx';
import { APP_NOME } from '@shared/branding.js';
import { ProfiloUtente } from './Profilo.jsx';

function Guscio({ children }) {
  return (
    <div className="gate">
      <div className="center">{children}</div>
      <AppFooter />
    </div>
  );
}

function AccediNumero() {
  const [numero, setNumero] = useState(new URLSearchParams(window.location.search).get('tel') || '');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { token } = await callFn('accediConNumero', { telefono: numero.trim(), deviceId: deviceId() });
      await signInWithCustomToken(auth, token);
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <form className="auth card" onSubmit={submit}>
      <div className="hero"><ShieldCheck size={56} /><h2>{APP_NOME}</h2></div>
      <Field label="Numero di cellulare">
        <input type="tel" required autoComplete="tel" placeholder="es. 347 1234567" value={numero} onChange={(e) => setNumero(e.target.value)} />
      </Field>
      <button className="btn" disabled={busy}>{busy ? 'Accesso…' : 'Accedi'}</button>
      <p className="muted small">Se il tuo numero non è registrato, chiedi al responsabile.</p>
    </form>
  );
}

function NonAbilitato() {
  return (
    <div className="auth card">
      <h2>Accesso non abilitato</h2>
      <p>Il tuo numero non risulta registrato. Contatta il responsabile della tua zona.</p>
      <button className="btn" onClick={() => signOut(auth)}>Indietro</button>
    </div>
  );
}

// Accesso con il solo numero. Niente SMS: il primo dispositivo che entra resta legato all'account.
export function GateUtenti({ children }) {
  const { loading, user, profile, authTime } = useAuth();

  // Scollegato dal responsabile: se la sessione è stata revocata dopo l'accesso, esci subito.
  useEffect(() => {
    const rev = profile?.sessioneRevocataAt?.toMillis?.();
    if (user && rev && authTime && rev > authTime) signOut(auth).catch(() => {});
  }, [user, profile, authTime]);

  if (loading) return <Guscio><p className="muted">Caricamento…</p></Guscio>;
  if (!user) return <Guscio><AccediNumero /></Guscio>;
  if (!profile) return <Guscio><NonAbilitato /></Guscio>;
  if (!profile.completato) return <Guscio><div className="auth"><ProfiloUtente completamento /></div></Guscio>;
  return children;
}
