import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase.js';
import { useAuth } from './auth.jsx';

// Testi segnaposto di header e footer: da personalizzare qui, valgono per tutte le app.
const HEADER_TESTO = 'Intestazione da personalizzare';
const FOOTER_TESTO = 'Testo del footer da personalizzare';

// Layout comune: header + barra con menu hamburger + contenuto + footer.
export function Shell({ menu, page, onNavigate, children }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const go = (k) => {
    setOpen(false);
    onNavigate(k);
  };
  return (
    <>
      <header className="app-header">{HEADER_TESTO}</header>
      <div className="bar">
        <button className="burger" aria-label="Apri menu" aria-expanded={open} onClick={() => setOpen(true)}>☰</button>
        <h1>{menu[page] || __APP__.short}</h1>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <nav className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="drawer-head">
          <strong>{__APP__.name}</strong>
          <span className="small">{user?.phoneNumber || user?.email}</span>
        </div>
        {Object.entries(menu).map(([k, label]) => (
          <button key={k} className={k === page ? 'on' : ''} onClick={() => go(k)}>{label}</button>
        ))}
        <button onClick={() => signOut(auth)}>Esci</button>
        <div className="drawer-foot small muted">{__APP__.name} · v{__APP__.version}</div>
      </nav>
      <main>{children}</main>
      <footer className="app-footer">
        <span>{FOOTER_TESTO}</span>
        <span className="app-ver">v{__APP__.version} · {new Date().getFullYear()}</span>
      </footer>
    </>
  );
}
