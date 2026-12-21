import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase.js';
import { useAuth } from './auth.jsx';

// Layout comune: barra in alto + menu hamburger.
export function Shell({ menu, page, onNavigate, children }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const go = (k) => {
    setOpen(false);
    onNavigate(k);
  };
  return (
    <>
      <header className="bar">
        <button className="burger" aria-label="Apri menu" aria-expanded={open} onClick={() => setOpen(true)}>☰</button>
        <h1>{menu[page] || __APP__.short}</h1>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <nav className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="drawer-head">
          <strong>{__APP__.name}</strong>
          <span className="small">{user?.email}</span>
        </div>
        {Object.entries(menu).map(([k, label]) => (
          <button key={k} className={k === page ? 'on' : ''} onClick={() => go(k)}>{label}</button>
        ))}
        <button onClick={() => signOut(auth)}>Esci</button>
      </nav>
      <main>{children}</main>
    </>
  );
}
