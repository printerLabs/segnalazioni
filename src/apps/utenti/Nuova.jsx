import { useRef, useState } from 'react';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@shared/firebase.js';
import { useAuth } from '@shared/auth.jsx';
import { useLista } from '@shared/Geo.jsx';
import { Field, errore, toast } from '@shared/ui.jsx';
import { Paperclip, Mic, Image as ImgIco, Video as VidIco, X, MapPin } from '@shared/icons.jsx';
import { geoDi } from '@shared/stati.js';

const MAX_MB = 50;
const MAX_DESC = 360;
const tipoDi = (mime) => (mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : 'audio');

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
  const { voci: eventi } = useLista('evento', null);
  const { voci: viabilita } = useLista('viabilita', null);
  const [f, setF] = useState({ eventoId: '', targa: '', colore: '', marca: '', modello: '', tipoVia: '', viaNome: '', civico: '', testo: '' });
  const [segnalaAuto, setSegnalaAuto] = useState(false);
  const [coord, setCoord] = useState(null);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const input = useRef();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const evento = eventi.find((x) => x.id === f.eventoId);

  const tagPosizione = () => {
    if (!navigator.geolocation) return toast('Geolocalizzazione non disponibile.');
    toast('Rilevamento posizione…');
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoord({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) }),
      () => toast('Impossibile ottenere la posizione. Controlla i permessi.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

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
        codice: '',
        evento: evento?.nome || '',
        descrizioneStd: evento?.testo || '',
        targa: segnalaAuto ? f.targa.trim().toUpperCase() : '',
        colore: segnalaAuto ? f.colore.trim() : '',
        marca: segnalaAuto ? f.marca.trim() : '',
        modello: segnalaAuto ? f.modello.trim() : '',
        tipoVia: f.tipoVia,
        viaNome: f.viaNome.trim(),
        civico: f.civico.trim(),
        indirizzo: [f.tipoVia, f.viaNome.trim(), f.civico.trim()].filter(Boolean).join(' '),
        coordinate: coord,
        testo: f.testo.trim(),
        allegati,
        ...geoDi(profile),
        consegna: 'inviato',
        ultimoMsgAt: serverTimestamp(),
        ultimoMsgDa: 'utente',
        stato: 'in_attesa',
        accettataZona: null,
        presaSipol: null,
        trasmessaSipol: false,
        responsabileUid: null,
        stazioneUid: null,
        priorita: null,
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
      <Field label="Evento">
        <select required value={f.eventoId} onChange={set('eventoId')}>
          <option value="">— seleziona —</option>
          {eventi.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </Field>
      {eventi.length === 0 && <p className="muted small">Nessun evento disponibile: chiedi al super admin di caricarli.</p>}
      {evento?.testo && (
        <Field label="Descrizione">
          <textarea readOnly value={evento.testo} style={{ minHeight: '4rem', background: '#f2f4f7' }} />
        </Field>
      )}
      <div className="gruppo gruppo-auto">
        <label className="gruppo-tit gruppo-check">
          <input type="checkbox" checked={segnalaAuto} onChange={(e) => setSegnalaAuto(e.target.checked)} /> Segnala auto
        </label>
        <div className="row" style={{ gap: '.5rem', alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 110px' }}>
            <Field label="Targa">
              <input maxLength={15} placeholder="es. AB123CD" disabled={!segnalaAuto} value={f.targa} onChange={(e) => setF({ ...f, targa: e.target.value.toUpperCase() })} />
            </Field>
          </div>
          <div style={{ flex: '1 1 90px' }}>
            <Field label="Colore"><input maxLength={20} disabled={!segnalaAuto} value={f.colore} onChange={set('colore')} /></Field>
          </div>
          <div style={{ flex: '1 1 90px' }}>
            <Field label="Marca"><input maxLength={30} disabled={!segnalaAuto} value={f.marca} onChange={set('marca')} /></Field>
          </div>
          <div style={{ flex: '1 1 90px' }}>
            <Field label="Modello"><input maxLength={30} disabled={!segnalaAuto} value={f.modello} onChange={set('modello')} /></Field>
          </div>
        </div>
      </div>
      <div className="gruppo gruppo-indirizzo">
        <div className="gruppo-tit">Compilazione indirizzo</div>
        <div className="row" style={{ gap: '.5rem', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 120px' }}>
            <Field label="Tipologia di strada">
              <select value={f.tipoVia} onChange={set('tipoVia')}>
                <option value="">Seleziona tipologia</option>
                {viabilita.map((v) => <option key={v.id} value={v.nome}>{v.nome}</option>)}
              </select>
            </Field>
          </div>
          <div style={{ flex: '2 1 160px' }}>
            <Field label="Nome della strada"><input maxLength={120} placeholder="Es. Giacomo Matteotti" value={f.viaNome} onChange={set('viaNome')} /></Field>
          </div>
          <div style={{ flex: '0 1 90px' }}>
            <Field label="Numero civico"><input maxLength={10} placeholder="Es. 34 oppure 34/A" value={f.civico} onChange={set('civico')} /></Field>
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button type="button" className="btn ghost small" onClick={tagPosizione}><MapPin size={15} /> Posizione GPS</button>
          </div>
        </div>
        {coord && (
          <div className="small" style={{ marginTop: '.4rem' }}>
            <a href={`https://maps.google.com/?q=${coord.lat},${coord.lng}`} target="_blank" rel="noreferrer">{coord.lat}, {coord.lng}</a>
            {' '}<button type="button" className="icon" aria-label="Rimuovi posizione" onClick={() => setCoord(null)}><X size={14} /></button>
          </div>
        )}
      </div>
      <Field label={`Breve descrizione (max ${MAX_DESC} caratteri)`}>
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
