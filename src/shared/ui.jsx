import { useEffect, useState } from 'react';
import { dataIt, luogo, STATO, CONSEGNA } from './stati.js';
import { FOOTER_TESTO, HEADER_TESTO } from './branding.js';

// ---- Toast ----
let push = () => {};
export const toast = (text) => push(text);

export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    push = (text) => {
      const id = Math.random();
      setItems((l) => [...l, { id, text }]);
      setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 5000);
    };
  }, []);
  return (
    <div className="toasts">
      {items.map((t) => <div key={t.id} className="toast">{t.text}</div>)}
    </div>
  );
}

export const errore = (e) => toast(e?.message || 'Errore');

// ---- Elementi di base ----
const ETICHETTE = { ...STATO, ...CONSEGNA };
export function Badge({ stato }) {
  if (!stato) return null;
  return <span className={`badge badge-${stato}`}>{ETICHETTE[stato] || stato}</span>;
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="filtro">
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Filtro">
        {Object.entries(tabs).map(([k, label]) => (
          <option key={k} value={k}>{label}</option>
        ))}
      </select>
    </div>
  );
}

export function Stato({ loading, error, vuoto, children }) {
  if (loading) return <p className="muted">Caricamento…</p>;
  if (error) return <p className="err">{error.message}</p>;
  if (vuoto) return <p className="muted">{children || 'Nessun elemento.'}</p>;
  return null;
}

export function Allegati({ items }) {
  if (!items?.length) return null;
  return (
    <div className="allegati">
      {items.map((a, i) =>
        a.tipo === 'image' ? <a key={i} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.nome || 'immagine'} loading="lazy" /></a>
        : a.tipo === 'video' ? <video key={i} src={a.url} controls preload="metadata" />
        : <audio key={i} src={a.url} controls preload="metadata" />
      )}
    </div>
  );
}

// Card di una comunicazione. Non mostra mai dati personali: chi li puo' vedere li passa come children.
export function ComCard({ c, badge, children }) {
  return (
    <article className="card">
      <header className="card-head">
        <time>{dataIt(c.createdAt)}</time>
        {badge}
      </header>
      {luogo(c) && <div className="muted small">{luogo(c)}</div>}
      <p className="testo">{c.testo}</p>
      <Allegati items={c.allegati} />
      {children}
    </article>
  );
}

// ---- Header e footer comuni ----
export function AppHeader() {
  return <header className="app-header">{HEADER_TESTO}</header>;
}

export function AppFooter() {
  return (
    <footer className="app-footer">
      <span>{FOOTER_TESTO}</span>
      <span className="app-ver">v{__APP__.version} · {new Date().getFullYear()}</span>
    </footer>
  );
}
