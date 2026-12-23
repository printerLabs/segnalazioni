import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase.js';
import { useAuth } from './auth.jsx';
import { AppFooter, AppHeader } from './ui.jsx';

// Layout comune: header + barra con menu hamburger + contenuto + footer.
export function Shell({ menu, page, onNavigate, children, logout = true }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const go = (k) => {
    setOpen(false);
    onNavigate(k);
  };
  return (
    <>
      <AppHeader />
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
        {logout && <button onClick={() => signOut(auth)}>Esci</button>}
        <div className="drawer-foot small muted">{__APP__.name} · v{__APP__.version}</div>
      </nav>
      <main>{children}</main>
      <AppFooter />
    </>
  );
}
