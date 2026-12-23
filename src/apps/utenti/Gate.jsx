import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { LoginTelefono } from '@shared/LoginGate.jsx';
import { AppFooter, AppHeader, Tabs } from '@shared/ui.jsx';
import { RichiestaForm } from './RichiestaForm.jsx';

const TABS = { richiesta: 'Registrati', accedi: 'Accedi' };

function Guscio({ children }) {
  return (
    <div className="gate">
      <AppHeader />
      <div className="center">{children}</div>
      <AppFooter />
    </div>
  );
}

function InAttesa() {
  return (
    <div className="auth card">
      <h2>In attesa di approvazione</h2>
      <p>Il tuo numero non è ancora abilitato. La richiesta è al vaglio del responsabile della zona.</p>
      <p className="muted small">Quando sarà approvata potrai accedere da qui.</p>
      <button className="btn" onClick={() => signOut(auth)}>Esci</button>
    </div>
  );
}

// Accesso riservato agli utenti approvati. Chi non ha profilo (non approvato) non entra.
export function GateUtenti({ children }) {
  const { loading, user, profile } = useAuth();
  const tel = new URLSearchParams(window.location.search).get('tel') || '';
  const [tab, setTab] = useState(tel ? 'accedi' : 'richiesta');

  if (loading) return <Guscio><p className="muted">Caricamento…</p></Guscio>;
  if (!user) {
    return (
      <Guscio>
        <div className="auth">
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
          {tab === 'richiesta' ? <RichiestaForm /> : <LoginTelefono numeroIniziale={tel} />}
        </div>
      </Guscio>
    );
  }
  if (!profile) return <Guscio><InAttesa /></Guscio>;
  return children;
}
