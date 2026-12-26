import { useRef, useState } from 'react';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase.js';
import { Paperclip, Mic, Image as ImgIco, Video as VidIco, X } from './icons.jsx';
import { toast } from './ui.jsx';

export const MAX_MB = 50;
export const tipoDi = (mime) => (mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : 'audio');

// Registratore vocale (ritorna un File audio).
export function Registratore({ onAudio }) {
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

// Selettore allegati + elenco con rimozione. `files`/`setFiles` gestiti dal chiamante.
export function Allegatore({ files, setFiles }) {
  const input = useRef();
  const add = (list) => {
    const ok = [];
    for (const file of list) {
      if (!/^(image|audio|video)\//.test(file.type)) toast(`${file.name}: tipo non ammesso.`);
      else if (file.size > MAX_MB * 1024 * 1024) toast(`${file.name}: supera ${MAX_MB} MB.`);
      else ok.push(file);
    }
    setFiles((cur) => [...cur, ...ok]);
  };
  return (
    <>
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
    </>
  );
}

// Carica i file e ritorna gli allegati salvati.
export async function caricaAllegati(prefisso, docId, files) {
  const allegati = [];
  for (const [i, file] of files.entries()) {
    const r = ref(storage, `${prefisso}/${docId}/${i}-${file.name.replace(/[^\w.-]/g, '_')}`);
    await uploadBytes(r, file, { contentType: file.type });
    allegati.push({ tipo: tipoDi(file.type), url: await getDownloadURL(r), nome: file.name });
  }
  return allegati;
}
