import { useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { attivaPush } from '@shared/push.js';
import { Field, errore, toast } from '@shared/ui.jsx';
import { luogo } from '@shared/stati.js';

// Dati dell'utente. Nome, cognome, telefono e zona li ha impostati il responsabile (sola lettura).
// L'utente completa, se vuole, età e foto avatar. `completamento` aggiunge il pulsante "Salta".
export function ProfiloUtente({ completamento = false, onFatto }) {
  const { user, profile } = useAuth();
  const [eta, setEta] = useState(profile?.eta ?? '');
  const [file, setFile] = useState(null);
  const [anteprima, setAnteprima] = useState(profile?.avatar || '');
  const [busy, setBusy] = useState(false);
  const input = useRef();

  const scegli = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast('Scegli un\u2019immagine.');
    if (f.size > 5 * 1024 * 1024) return toast('Immagine troppo grande (max 5 MB).');
    setFile(f);
    setAnteprima(URL.createObjectURL(f));
  };

  const salva = async (completo) => {
    setBusy(true);
    try {
      const data = { completato: true };
      if (completo) {
        data.eta = eta === '' ? null : Number(eta);
        if (file) {
          const r = ref(storage, `avatars/${user.uid}/foto`);
          await uploadBytes(r, file, { contentType: file.type });
          data.avatar = await getDownloadURL(r);
        }
      }
      await updateDoc(doc(db, 'users', user.uid), data);
      toast('Dati salvati.');
      onFatto?.();
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  const notifiche = async () => {
    try {
      const r = await attivaPush(user.uid, true);
      toast(r === 'granted' ? 'Notifiche attive.' : r === 'non-supportato' ? 'Notifiche non supportate su questo browser.' : 'Permesso notifiche negato.');
    } catch (err) {
      errore(err);
    }
  };

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); salva(true); }}>
      {completamento && <h2>Completa il profilo</h2>}
      <div className="row" style={{ alignItems: 'center', gap: '1rem' }}>
        <img src={anteprima || '/icon.svg'} alt="avatar" width="72" height="72"
          style={{ borderRadius: '50%', objectFit: 'cover', background: '#e6e9ee' }} />
        <button type="button" className="btn ghost small" onClick={() => input.current.click()}>Scegli foto</button>
        <input ref={input} type="file" hidden accept="image/*" onChange={scegli} />
      </div>
      <p className="small" style={{ marginTop: '.75rem' }}>
        <strong>{profile?.nome} {profile?.cognome}</strong><br />
        {user.phoneNumber}{luogo(profile || {}) ? ` · ${luogo(profile)}` : ''}
      </p>
      <Field label="Età (facoltativa)"><input type="number" min="1" max="120" value={eta} onChange={(e) => setEta(e.target.value)} /></Field>
      <div className="row">
        <button className="btn" disabled={busy}>Salva</button>
        {completamento && <button type="button" className="btn ghost" disabled={busy} onClick={() => salva(false)}>Salta</button>}
        <button type="button" className="btn ghost" onClick={notifiche}>Attiva notifiche</button>
      </div>
    </form>
  );
}
