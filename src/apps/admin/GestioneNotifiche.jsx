import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { BENVENUTO_DEFAULT, BENVENUTO_TITOLO_DEFAULT } from '@shared/branding.js';
import { Field, errore, toast } from '@shared/ui.jsx';

const ref = doc(db, 'config', 'notifiche');

// Testo della notifica inviata all'utente al primo accesso completato.
export function GestioneNotifiche() {
  const [titolo, setTitolo] = useState(BENVENUTO_TITOLO_DEFAULT);
  const [testo, setTesto] = useState(BENVENUTO_DEFAULT);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDoc(ref)
      .then((s) => {
        const d = s.exists() ? s.data() : {};
        setTitolo(d.benvenutoTitolo || BENVENUTO_TITOLO_DEFAULT);
        setTesto(d.benvenuto != null ? d.benvenuto : BENVENUTO_DEFAULT);
      })
      .catch(() => {});
  }, []);

  const salva = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await setDoc(ref, { benvenutoTitolo: titolo.trim(), benvenuto: testo.trim() }, { merge: true });
      toast('Notifica di benvenuto salvata.');
    } catch (err) { errore(err); }
    setBusy(false);
  };

  return (
    <section className="card" style={{ maxWidth: 640 }}>
      <h2>Notifica di benvenuto</h2>
      <p className="muted small">Inviata automaticamente all'utente al primo accesso completato. Segnaposto:
        {' '}<code>{'{nome}'}</code> <code>{'{app}'}</code>.</p>
      <form onSubmit={salva}>
        <Field label="Titolo">
          <input value={titolo} onChange={(e) => setTitolo(e.target.value)} />
        </Field>
        <Field label="Testo">
          <textarea rows={5} value={testo} onChange={(e) => setTesto(e.target.value)} />
        </Field>
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? 'Salvo…' : 'Salva'}</button>
          <button type="button" className="btn ghost" disabled={busy}
            onClick={() => { setTitolo(BENVENUTO_TITOLO_DEFAULT); setTesto(BENVENUTO_DEFAULT); }}>Ripristina predefinito</button>
        </div>
      </form>
    </section>
  );
}
