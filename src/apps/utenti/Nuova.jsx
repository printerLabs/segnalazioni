import { useRef, useState } from 'react';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { Field, errore, toast } from '@shared/ui.jsx';
import { geoDi } from '@shared/stati.js';

const MAX_MB = 50;
const tipoDi = (mime) => (mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : 'audio');

// Registrazione di un messaggio vocale dal microfono.
function Registratore({ onAudio }) {
  const [rec, setRec] = useState(null);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = (r.mimeType || 'audio/webm').split(';')[0];
        onAudio(new File(chunks, `vocale-${Date.now()}.${type.split('/')[1]}`, { type }));
        setRec(null);
      };
      r.start();
      setRec(r);
    } catch {
      toast('Microfono non disponibile o permesso negato.');
    }
  };

  if (!navigator.mediaDevices || !window.MediaRecorder) return null;
  return rec
    ? <button type="button" className="btn danger" onClick={() => rec.stop()}>■ Ferma registrazione</button>
    : <button type="button" className="btn ghost" onClick={start}>🎤 Registra vocale</button>;
}

export function Nuova({ onDone }) {
  const { user, profile } = useAuth();
  const [testo, setTesto] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const input = useRef();

  const add = (list) => {
    const ok = [];
    for (const f of list) {
      if (!/^(image|audio|video)\//.test(f.type)) toast(`${f.name}: tipo di file non ammesso.`);
      else if (f.size > MAX_MB * 1024 * 1024) toast(`${f.name}: supera ${MAX_MB} MB.`);
      else ok.push(f);
    }
    setFiles((cur) => [...cur, ...ok]);
  };

  const invia = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const docRef = doc(collection(db, 'comunicazioni'));
      const allegati = [];
      for (const [i, f] of files.entries()) {
        const r = ref(storage, `allegati/${docRef.id}/${i}-${f.name.replace(/[^\w.-]/g, '_')}`);
        await uploadBytes(r, f, { contentType: f.type });
        allegati.push({ tipo: tipoDi(f.type), url: await getDownloadURL(r), nome: f.name });
      }
      await setDoc(docRef, {
        uid: user.uid,
        testo: testo.trim(),
        allegati,
        ...geoDi(profile),
        statoResponsabile: 'inviato',
        motivoRifiuto: '',
        statoStazione: null,
        notaStazione: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      toast('Comunicazione inviata al responsabile.');
      onDone();
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  if (!profile?.zona) return <p className="card">Completa prima i dati della tua zona nella pagina Account.</p>;

  return (
    <form className="card" onSubmit={invia}>
      <p className="muted small">{new Date().toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
      <Field label="Messaggio">
        <textarea required maxLength={5000} value={testo} onChange={(e) => setTesto(e.target.value)} />
      </Field>

      <div className="row">
        <button type="button" className="btn ghost" onClick={() => input.current.click()}>📎 Immagine / video / audio</button>
        <Registratore onAudio={(f) => add([f])} />
        <input ref={input} type="file" hidden multiple accept="image/*,video/*,audio/*"
          onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>

      {files.length > 0 && (
        <ul className="voci" style={{ marginTop: '.75rem' }}>
          {files.map((f, i) => (
            <li key={i}>
              <span className="nome">{f.name} <span className="muted small">({(f.size / 1048576).toFixed(1)} MB)</span></span>
              <button type="button" className="icon" aria-label={`Rimuovi ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
            </li>
          ))}
        </ul>
      )}

      <div className="row" style={{ marginTop: '1rem' }}>
        <button className="btn" disabled={busy}>{busy ? 'Invio…' : 'Invia al responsabile'}</button>
        <button type="button" className="btn ghost" onClick={onDone}>Annulla</button>
      </div>
    </form>
  );
}
