import { useRef, useState } from 'react';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useLista } from '@shared/Geo.jsx';
import { Field, errore, toast } from '@shared/ui.jsx';
import { Paperclip, Mic, Image as ImgIco, Video as VidIco, X } from '@shared/icons.jsx';
import { geoDi } from '@shared/stati.js';

const MAX_MB = 50;
const MAX_DESC = 360;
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
    ? <button type="button" className="btn danger" onClick={() => rec.stop()}>■ Ferma</button>
    : <button type="button" className="btn ghost" onClick={start}><Mic size={16} /> Registra vocale</button>;
}

export function Nuova({ onDone }) {
  const { user, profile } = useAuth();
  const { voci: motivi } = useLista('motivo', null);
  const [f, setF] = useState({ titolo: '', motivo: '', indirizzo: '', testo: '' });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const input = useRef();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = (list) => {
    const ok = [];
    for (const file of list) {
      if (!/^(image|audio|video)\//.test(file.type)) toast(`${file.name}: tipo non ammesso.`);
      else if (file.size > MAX_MB * 1024 * 1024) toast(`${file.name}: supera ${MAX_MB} MB.`);
      else ok.push(file);
    }
    setFiles((cur) => [...cur, ...ok]);
  };

  const invia = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const docRef = doc(collection(db, 'comunicazioni'));
      const allegati = [];
      for (const [i, file] of files.entries()) {
        const r = ref(storage, `allegati/${docRef.id}/${i}-${file.name.replace(/[^\w.-]/g, '_')}`);
        await uploadBytes(r, file, { contentType: file.type });
        allegati.push({ tipo: tipoDi(file.type), url: await getDownloadURL(r), nome: file.name });
      }
      await setDoc(docRef, {
        uid: user.uid,
        titolo: f.titolo.trim(),
        motivoId: f.motivo,
        motivoNome: motivi.find((m) => m.id === f.motivo)?.nome || '',
        indirizzo: f.indirizzo.trim(),
        testo: f.testo.trim(),
        allegati,
        ...geoDi(profile),
        consegna: 'inviato',
        stato: 'in_attesa',
        accettataZona: null,
        presaSipol: null,
        trasmessaSipol: false,
        responsabileUid: null,
        stazioneUid: null,
        motivoRifiuto: '',
        chiusaNota: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      toast('Segnalazione inviata.');
      onDone();
    } catch (err) {
      errore(err);
    }
    setBusy(false);
  };

  if (!profile?.zona) return <p className="card">Zona non impostata: contatta il responsabile.</p>;

  return (
    <form className="card" onSubmit={invia}>
      <h2>Invia segnalazione</h2>
      <Field label="Titolo"><input required maxLength={120} value={f.titolo} onChange={set('titolo')} /></Field>
      <Field label="Motivo">
        <select required value={f.motivo} onChange={set('motivo')}>
          <option value="">— seleziona —</option>
          {motivi.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </Field>
      {motivi.length === 0 && <p className="muted small">Nessun motivo disponibile: chiedi al super admin di crearli.</p>}
      <Field label="Indirizzo / Posizione"><input maxLength={200} placeholder="es. via Giacomo Matteotti 34" value={f.indirizzo} onChange={set('indirizzo')} /></Field>
      <Field label={`Descrizione (max ${MAX_DESC} caratteri)`}>
        <textarea required maxLength={MAX_DESC} value={f.testo} onChange={set('testo')} />
      </Field>
      <div className="small muted" style={{ textAlign: 'right', marginTop: '-.5rem' }}>{f.testo.length}/{MAX_DESC}</div>

      <div className="row">
        <button type="button" className="btn ghost" onClick={() => input.current.click()}><Paperclip size={16} /> Immagine / video / audio</button>
        <Registratore onAudio={(file) => add([file])} />
        <input ref={input} type="file" hidden multiple accept="image/*,video/*,audio/*"
          onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>

      {files.length > 0 && (
        <ul className="voci" style={{ marginTop: '.75rem' }}>
          {files.map((file, i) => (
            <li key={i}>
              <span className="nome">
                {file.type.startsWith('image/') ? <ImgIco size={14} /> : file.type.startsWith('video/') ? <VidIco size={14} /> : <Mic size={14} />}
                {' '}{file.name} <span className="muted small">({(file.size / 1048576).toFixed(1)} MB)</span>
              </span>
              <button type="button" className="icon" aria-label={`Rimuovi ${file.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={16} /></button>
            </li>
          ))}
        </ul>
      )}

      <div className="row" style={{ marginTop: '1rem' }}>
        <button className="btn" disabled={busy}>{busy ? 'Invio…' : 'Invia'}</button>
        <button type="button" className="btn ghost" onClick={onDone}>Annulla</button>
      </div>
    </form>
  );
}
