import { useState } from 'react';
import { useAuth } from './auth.jsx';
import { APP_NOME, STAZIONE_NOME } from './branding.js';
import { comuneZona, idPubblico } from './stati.js';
import {
  House, Search, Plus, Bell, TriangleAlert, Landmark, User, Users, Bookmark, Settings, X, ShieldCheck, Megaphone,
} from './icons.jsx';

const inizialeCognome = (p) => (p?.cognome ? ` ${p.cognome[0].toUpperCase()}.` : '');

// Layout dell'app utenti: intestazione + menu laterale + barra di navigazione in basso.
export function ShellU({ page, onNavigate, avvisi = 0, avvisiCitt = 0, comunicazioni = 0, children }) {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const go = (k) => { setOpen(false); onNavigate(k); };

  const voci = [
    ['home', 'Home', House],
    ['profilo', 'Il mio profilo', User],
    ['avvisicitt', 'Avvisi cittadini', Megaphone, avvisiCitt],
    ['coordinatori', 'Coordinatori', Users],
    ['comunicazioni', 'Comunicazioni', Landmark, comunicazioni],
    ['archivio', 'Archivio', Bookmark],
    ['impostazioni', 'Impostazioni', Settings],
  ];

  return (
    <>
      <div className="u-header">
        <div className="u-top">
          <button className="burger" aria-label="Apri menu" onClick={() => setOpen(true)}><span style={{ fontSize: '1.4rem', lineHeight: 1 }}>☰</span></button>
          <span className="u-greet">ID: #{idPubblico(user?.uid)}</span>
          <button className="inst" aria-label={STAZIONE_NOME} title={STAZIONE_NOME} onClick={() => go('comunicazioni')}><ShieldCheck size={28} /></button>
        </div>
        {profile && comuneZona(profile) && (
          <div className="u-sub"><span>{comuneZona(profile)}</span></div>
        )}
      </div>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <nav className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="drawer-head" style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <strong style={{ fontSize: '1.25rem', letterSpacing: '.5px' }}>{APP_NOME}</strong>
          </div>
          <button className="icon" style={{ color: '#fff' }} aria-label="Chiudi" onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        {voci.map(([k, label, Ico, count]) => (
          <button key={k} className={k === page ? 'on' : ''} onClick={() => go(k)}>
            <span className="ico"><Ico size={18} /></span>{label}
            {count > 0 && <span className="count">{count}</span>}
          </button>
        ))}
        <div className="drawer-foot small muted">{APP_NOME} · v{__APP__.version} (build {__APP__.built || '—'})</div>
      </nav>

      <main className="u-main">{children}</main>

      <nav className="bottomnav">
        <button className={page === 'home' ? 'on' : ''} onClick={() => go('home')}><House size={22} />Home</button>
        <button className={page === 'cerca' ? 'on' : ''} onClick={() => go('cerca')}><Search size={22} />Cerca</button>
        <button className="fab" aria-label="Nuova segnalazione" onClick={() => go('nuova')}><span><Plus size={26} /></span></button>
        <button className={page === 'avvisi' ? 'on' : ''} onClick={() => go('avvisi')}>
          <Bell size={22} />Avvisi{avvisi > 0 && <span className="navbadge">{avvisi > 99 ? '99+' : avvisi}</span>}
        </button>
        <button className={page === 'emergenza' ? 'on' : ''} onClick={() => go('emergenza')}><TriangleAlert size={22} />Emergenza</button>
      </nav>
    </>
  );
}
