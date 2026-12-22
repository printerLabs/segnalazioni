import { useEffect, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { useAuth } from './auth.jsx';
import { GeoSelects } from './Geo.jsx';
import { attivaPush } from './push.js';
import { Field, errore, toast } from './ui.jsx';
import { geoDi, luogo, RUOLI } from './stati.js';

// Pagina Account.
// geoModificabile: solo gli utenti cambiano la propria zona (lo staff la riceve da chi lo crea).
// telefonoFisso: per gli utenti via SMS il telefono è l'identità di accesso, non modificabile.
export function Account({ geoModificabile = false, telefonoFisso = false }) {
  const { user, role, profile } = useAuth();
  const [f, setF] = useState({ nome: '', cognome: '', eta: '', telefono: '' });
  const [geo, setGeo] = useState(geoDi());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setF({ nome: profile.nome || '', cognome: profile.cognome || '', eta: profile.eta ?? '', telefono: profile.telefono || '' });
    setGeo(geoDi(profile));
  }, [profile]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const salva = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        nome: f.nome.trim(),
        cognome: f.cognome.trim(),
        eta: f.eta === '' ? null : Number(f.eta),
        ...(telefonoFisso ? {} : { telefono: f.telefono.trim() }),
        ...(geoModificabile ? geo : {}),
      });
      toast('Dati salvati.');
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  const notifiche = async () => {
    try {
      const r = await attivaPush(user.uid, true);
      toast(r === 'granted' ? 'Notifiche attive su questo dispositivo.'
        : r === 'non-supportato' ? 'Questo browser non supporta le notifiche push.'
        : 'Permesso notifiche negato: abilitalo dalle impostazioni del browser.');
    } catch (err) {
      errore(err);
    }
  };

  return (
    <form className="card" onSubmit={salva}>
      <p className="muted small">{user.phoneNumber || user.email} · {RUOLI[role]}</p>
      <div className="grid2">
        <Field label="Nome"><input required value={f.nome} onChange={set('nome')} /></Field>
        <Field label="Cognome"><input required value={f.cognome} onChange={set('cognome')} /></Field>
        <Field label="Età"><input type="number" min="1" max="120" value={f.eta} onChange={set('eta')} /></Field>
        <Field label="Telefono"><input type="tel" value={f.telefono} disabled={telefonoFisso} onChange={set('telefono')} /></Field>
      </div>
      {geoModificabile
        ? <GeoSelects value={geo} onChange={setGeo} required />
        : luogo(profile || {}) && <p className="small">Zona assegnata: <strong>{luogo(profile)}</strong></p>}
      <div className="row">
        <button className="btn" disabled={busy}>Salva</button>
        <button type="button" className="btn ghost" onClick={notifiche}>Attiva notifiche</button>
      </div>
    </form>
  );
}
