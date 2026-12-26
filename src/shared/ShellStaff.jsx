import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase.js';
import { useAuth } from './auth.jsx';
import { Menu, User, X, ShieldPeople } from './icons.jsx';

const inizialeCognome = (p) => (p?.cognome ? ` ${p.cognome[0].toUpperCase()}.` : '');

// Layout delle app staff con lo stile dell'app utenti:
// header con saluto, menu laterale e barra di navigazione in basso.
// menu: [{ key, label, Ico, count? }]. Se > 5 voci, la barra mostra le prime 4 + "Altro".
export function ShellStaff({ menu, page, onNavigate, children, sub }) {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const go = (k) => { setOpen(false); onNavigate(k); };

  const bottom = menu.length <= 5
    ? menu
    : [...menu.slice(0, 4), { key: '__altro__', label: 'Altro', Ico: Menu, altro: true }];

  return (
    <>
      <div className="u-header">
        <div className="u-top">
          <button className="burger" aria-label="Apri menu" onClick={() => setOpen(true)}><span style={{ fontSize: '1.4rem', lineHeight: 1 }}>☰</span></button>
          <span className="u-greet">Ciao, {profile?.nome || user?.email || 'operatore'}{inizialeCognome(profile)}</span>
          <button className="inst" aria-label="Account" title="Account" onClick={() => go('account')}><ShieldPeople size={24} /></button>
        </div>
        {sub && <div className="u-sub"><span>{sub}</span></div>}
      </div>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <nav className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="drawer-head" style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <strong>{profile?.nome} {profile?.cognome}</strong>
            <div className="small">{__APP__.name}</div>
          </div>
          <button className="icon" style={{ color: '#fff' }} aria-label="Chiudi" onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        {menu.map(({ key, label, Ico, count }) => (
          <button key={key} className={key === page ? 'on' : ''} onClick={() => go(key)}>
            <span className="ico"><Ico size={18} /></span>{label}
            {count > 0 && <span className="count">{count}</span>}
          </button>
        ))}
        <button onClick={() => signOut(auth)}><span className="ico"><X size={18} /></span>Esci</button>
        <div className="drawer-foot small muted">{__APP__.name} · v{__APP__.version} (build {__APP__.built || '—'})</div>
      </nav>

      <main className="u-main">{children}</main>

      <nav className="bottomnav">
        {bottom.map(({ key, label, Ico, count, altro }) => (
          <button key={key} className={key === page ? 'on' : ''}
            onClick={() => (altro ? setOpen(true) : go(key))}>
            <Ico size={22} />{label}
            {count > 0 && <span className="navbadge">{count > 99 ? '99+' : count}</span>}
          </button>
        ))}
      </nav>
    </>
  );
}
