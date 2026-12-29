import { useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { APP_NOME } from '@shared/branding.js';
import { PermessiControlli } from '@shared/permessi.jsx';
import { Field, errore, toast } from '@shared/ui.jsx';
import { MapPin } from '@shared/icons.jsx';

// Ricava le coordinate da un indirizzo (geocoding OpenStreetMap, lato browser dell'utente).
async function geocodifica(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=it&q=${encodeURIComponent(q)}`;
  const r = await fetch(url, { headers: { 'Accept-Language': 'it' } });
  if (!r.ok) throw new Error('Geocoding non disponibile.');
  const j = await r.json();
  if (!j.length) return null;
  return { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon) };
}

// Luogo da proteggere: l'utente indica l'indirizzo, ne ricaviamo le coordinate.
function LuogoProtetto() {
  const { user, profile } = useAuth();
  const [via, setVia] = useState('');
  const [numero, setNumero] = useState('');
  const [comune, setComune] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const l = profile?.luogoProtetto;
    if (l) { setVia(l.via || ''); setNumero(l.numero || ''); setComune(l.comune || profile?.comuneNome || ''); }
    else setComune(profile?.comuneNome || '');
  }, [profile?.luogoProtetto, profile?.comuneNome]);

  const l = profile?.luogoProtetto;

  const salva = async (e) => {
    e.preventDefault();
    if (!via.trim() || !comune.trim()) return toast('Inserisci almeno via e comune.');
    setBusy(true);
    try {
      const q = `${via.trim()} ${numero.trim()}, ${comune.trim()}, ${profile?.provincia || ''}, Italia`;
      let coord = null;
      try { coord = await geocodifica(q); } catch { /* salva comunque l'indirizzo */ }
      await updateDoc(doc(db, 'users', user.uid), {
        luogoProtetto: {
          via: via.trim(), numero: numero.trim(), comune: comune.trim(),
          lat: coord?.lat ?? null, lng: coord?.lng ?? null, at: serverTimestamp(),
        },
      });
      toast(coord ? 'Luogo salvato e posizione trovata.' : 'Luogo salvato, posizione non trovata: controlla l’indirizzo.');
    } catch (err) { errore(err); }
    setBusy(false);
  };

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Proteggi il tuo Luogo</h3>
      <p className="muted small">Indica l’indirizzo del luogo da proteggere: ricaviamo le coordinate e le inviamo al tuo responsabile.</p>
      <form onSubmit={salva}>
        <Field label="Via / Indirizzo"><input required placeholder="es. Via Roma" value={via} onChange={(e) => setVia(e.target.value)} /></Field>
        <div className="grid2">
          <Field label="Numero civico"><input placeholder="es. 12" value={numero} onChange={(e) => setNumero(e.target.value)} /></Field>
          <Field label="Comune"><input required value={comune} onChange={(e) => setComune(e.target.value)} /></Field>
        </div>
        {l?.lat != null && (
          <a className="geo-link" href={`https://www.google.com/maps?q=${l.lat},${l.lng}`} target="_blank" rel="noreferrer">
            <MapPin size={14} /> Posizione salvata: {l.lat.toFixed(4)}, {l.lng.toFixed(4)}
          </a>
        )}
        <div className="row" style={{ marginTop: '.5rem' }}>
          <button className="btn" disabled={busy}>{busy ? 'Salvo…' : 'Salva luogo'}</button>
        </div>
      </form>
    </div>
  );
}

export function Impostazioni() {
  const { user } = useAuth();
  return (
    <>
      <h2>Impostazioni</h2>
      <div className="card">
        <p className="small" style={{ marginTop: 0 }}><strong>Numero Autorizzato:</strong> {user?.phoneNumber || '—'}</p>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Autorizzazioni</h3>
        <p className="muted small">Attiva posizione e notifiche per usare tutte le funzioni dell’app.</p>
        <PermessiControlli />
      </div>
      <LuogoProtetto />
      <p className="muted small">{APP_NOME} · versione {__APP__.version} (build {__APP__.built || '—'})</p>
      <p className="muted small">Per uscire o cambiare telefono, contatta il tuo responsabile.</p>
    </>
  );
}
