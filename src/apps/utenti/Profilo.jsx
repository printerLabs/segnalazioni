import { useEffect, useRef, useState } from 'react';
import { deleteDoc, doc, getDoc, runTransaction, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { attivaPush } from '@shared/push.js';
import { Field, errore, toast } from '@shared/ui.jsx';
import { MapPin, Bell, Check } from '@shared/icons.jsx';
import { luogo, idPubblico } from '@shared/stati.js';

const slugNick = (s) => s.trim().toLowerCase();

async function nickLibero(slug) {
  const s = await getDoc(doc(db, 'nickname', slug));
  return !s.exists();
}
async function suggerisciNick(base) {
  for (let i = 2; i <= 99; i++) {
    const cand = `${base}${i}`;
    if (await nickLibero(slugNick(cand))) return cand;
  }
  return `${base}${Date.now() % 1000}`;
}

// Dati dell'utente. Nome, cognome, telefono e zona li ha impostati il responsabile (sola lettura).
// L'utente completa, se vuole, età e foto avatar. `completamento` aggiunge il pulsante "Salta".
export function ProfiloUtente({ completamento = false, onFatto }) {
  const { user, profile } = useAuth();
  const [eta, setEta] = useState(profile?.eta ?? '');
  const [nickname, setNickname] = useState(profile?.nickname || '');
  const [identita, setIdentita] = useState(profile?.identita === 'id' ? 'id' : 'nome');
  const idPub = idPubblico(user.uid);
  const [permGps, setPermGps] = useState('unknown');
  const [permNotif, setPermNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const [file, setFile] = useState(null);
  const [anteprima, setAnteprima] = useState(profile?.avatar || '');
  const [busy, setBusy] = useState(false);
  const input = useRef();

  // Stato permesso posizione (dove supportato).
  useEffect(() => {
    let st;
    if (navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' })
        .then((s) => { st = s; setPermGps(s.state); s.onchange = () => setPermGps(s.state); })
        .catch(() => setPermGps('unknown'));
    }
    return () => { if (st) st.onchange = null; };
  }, []);

  const chiediGps = () => {
    if (!navigator.geolocation) return toast('Posizione non disponibile su questo dispositivo.');
    toast('Richiesta posizione…');
    navigator.geolocation.getCurrentPosition(
      () => { setPermGps('granted'); toast('Posizione autorizzata.'); },
      (err) => { setPermGps(err.code === 1 ? 'denied' : 'prompt'); toast('Permesso posizione negato.'); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const chiediNotif = async () => {
    try {
      const r = await attivaPush(user.uid, true);
      setPermNotif(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
      toast(r === 'granted' ? 'Notifiche attive.' : r === 'non-supportato' ? 'Notifiche non supportate su questo browser.' : 'Permesso notifiche negato.');
    } catch (err) { errore(err); }
  };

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

        // --- Nickname disattivato per ora (riattivare quando richiesto) ---
        // const nick = nickname.trim();
        // if (nick) {
        //   if (!/^[A-Za-z0-9_]{3,20}$/.test(nick)) { toast('Nickname: 3-20 caratteri (lettere, numeri, _).'); setBusy(false); return; }
        //   const slug = slugNick(nick);
        //   const vecchioSlug = slugNick(profile?.nickname || '');
        //   if (slug !== vecchioSlug) {
        //     const ok = await runTransaction(db, async (tx) => {
        //       const r = doc(db, 'nickname', slug);
        //       const s = await tx.get(r);
        //       if (s.exists() && s.data().uid !== user.uid) return false;
        //       tx.set(r, { uid: user.uid });
        //       if (vecchioSlug) tx.delete(doc(db, 'nickname', vecchioSlug));
        //       return true;
        //     });
        //     if (!ok) {
        //       const sug = await suggerisciNick(nick);
        //       setNickname(sug);
        //       toast(`Nickname già in uso. Proposta: ${sug}`);
        //       setBusy(false);
        //       return;
        //     }
        //   }
        //   data.nickname = nick;
        // } else {
        //   if (profile?.nickname) await deleteDoc(doc(db, 'nickname', slugNick(profile.nickname))).catch(() => {});
        //   data.nickname = '';
        // }
        data.identita = identita === 'nickname' ? 'nome' : identita;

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
      {/* Nickname disattivato per ora (riattivare quando richiesto)
      <Field label="Nickname (facoltativo, univoco)">
        <input maxLength={20} placeholder="es. marco_v" value={nickname} onChange={(e) => setNickname(e.target.value)} />
      </Field>
      */}

      <fieldset className="gruppo" style={{ marginBottom: '.9rem' }}>
        <div className="gruppo-tit" style={{ marginBottom: '.4rem' }}>Identità visibile nella piattaforma</div>
        <label className={`idscelta${identita === 'nome' ? ' sel' : ''}`}><input type="radio" name="identita" checked={identita === 'nome'} onChange={() => setIdentita('nome')} /> Nome e cognome <span className="muted small">({profile?.nome} {profile?.cognome})</span></label>
        {/* Nickname disattivato per ora
        <label className={`idscelta${identita === 'nickname' ? ' sel' : ''}`}><input type="radio" name="identita" checked={identita === 'nickname'} onChange={() => setIdentita('nickname')} /> Nickname <span className="muted small">({nickname.trim() || '—'})</span></label>
        */}
        <label className={`idscelta${identita === 'id' ? ' sel' : ''}`}><input type="radio" name="identita" checked={identita === 'id'} onChange={() => setIdentita('id')} /> ID utente <span className="muted small">(#{idPub})</span></label>
      </fieldset>

      <fieldset className="gruppo" style={{ marginBottom: '.9rem' }}>
        <div className="gruppo-tit" style={{ marginBottom: '.4rem' }}>Permessi</div>
        <div className="row" style={{ alignItems: 'center', gap: '.6rem' }}>
          <button type="button" className="btn ghost small" disabled={permGps === 'granted'} onClick={chiediGps}><MapPin size={15} /> Posizione GPS</button>
          {permGps === 'granted' && <span className="perm-ok"><Check size={16} /> Ok</span>}
          {permGps === 'denied' && <span className="small" style={{ color: '#b71c1c' }}>Negato: abilita dalle impostazioni</span>}
        </div>
        <div className="row" style={{ alignItems: 'center', gap: '.6rem', marginTop: '.5rem' }}>
          <button type="button" className="btn ghost small" disabled={permNotif === 'granted' || permNotif === 'unsupported'} onClick={chiediNotif}><Bell size={15} /> Notifiche app</button>
          {permNotif === 'granted' && <span className="perm-ok"><Check size={16} /> Ok</span>}
          {permNotif === 'denied' && <span className="small" style={{ color: '#b71c1c' }}>Negato: abilita dalle impostazioni</span>}
          {permNotif === 'unsupported' && <span className="small muted">Non supportate</span>}
        </div>
      </fieldset>

      <div className="row">
        <button className="btn" disabled={busy}>Salva</button>
        {completamento && <button type="button" className="btn ghost" disabled={busy} onClick={() => salva(false)}>Salta</button>}
      </div>
    </form>
  );
}
