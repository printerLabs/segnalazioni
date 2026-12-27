import { useEffect, useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from './firebase.js';
import { useAuth } from './auth.jsx';
import { GeoSelects } from './Geo.jsx';
import { PermessiControlli } from './permessi.jsx';
import { Avatar } from './Avatar.jsx';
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
  const [file, setFile] = useState(null);
  const [anteprima, setAnteprima] = useState('');
  const [azzera, setAzzera] = useState(false);
  const input = useRef();

  useEffect(() => {
    if (!profile) return;
    setF({ nome: profile.nome || '', cognome: profile.cognome || '', eta: profile.eta ?? '', telefono: profile.telefono || '' });
    setGeo(geoDi(profile));
    setAnteprima(profile.avatar || '');
  }, [profile]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const scegli = (e) => {
    const img = e.target.files[0];
    if (!img) return;
    if (!img.type.startsWith('image/')) return toast('Scegli un\u2019immagine.');
    if (img.size > 5 * 1024 * 1024) return toast('Immagine troppo grande (max 5 MB).');
    setFile(img);
    setAzzera(false);
    setAnteprima(URL.createObjectURL(img));
  };

  const reimposta = () => { setFile(null); setAzzera(true); setAnteprima(''); };

  const salva = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = {
        nome: f.nome.trim(),
        cognome: f.cognome.trim(),
        eta: f.eta === '' ? null : Number(f.eta),
        ...(telefonoFisso ? {} : { telefono: f.telefono.trim() }),
        ...(geoModificabile ? geo : {}),
      };
      if (file) {
        const r = ref(storage, `avatars/${user.uid}/foto`);
        await uploadBytes(r, file, { contentType: file.type });
        data.avatar = await getDownloadURL(r);
      } else if (azzera) {
        data.avatar = '';
      }
      await updateDoc(doc(db, 'users', user.uid), data);
      toast('Dati salvati.');
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  return (
    <form className="card" onSubmit={salva}>
      <div className="row" style={{ alignItems: 'center', gap: '1rem' }}>
        <Avatar src={anteprima} size={72} />
        <button type="button" className="btn ghost small" onClick={() => input.current.click()}>Scegli foto</button>
        <button type="button" className="btn ghost small" onClick={reimposta}>Predefinito</button>
        <input ref={input} type="file" hidden accept="image/*" onChange={scegli} />
      </div>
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
      <PermessiControlli />
      <div className="row">
        <button className="btn" disabled={busy}>Salva</button>
      </div>
    </form>
  );
}
