import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@shared/firebase.js';
import { INVITO_DEFAULT } from '@shared/branding.js';
import { Field, errore, toast } from '@shared/ui.jsx';

const ref = doc(db, 'config', 'inviti');

// Testo globale usato nei messaggi di invito SMS/WhatsApp (app responsabili).
export function TestoInviti() {
  const [testo, setTesto] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDoc(ref)
      .then((s) => setTesto(s.exists() ? (s.data().testo || '') : INVITO_DEFAULT))
      .catch(() => setTesto(INVITO_DEFAULT));
  }, []);

  const salva = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await setDoc(ref, { testo: testo.trim() }, { merge: true });
      toast('Testo inviti salvato.');
    } catch (err) { errore(err); }
    setBusy(false);
  };

  return (
    <section className="card" style={{ maxWidth: 640 }}>
      <h2>Testo inviti SMS / WhatsApp</h2>
      <p className="muted small">Messaggio precompilato quando il coordinatore invita un utente. Segnaposto disponibili:
        {' '}<code>{'{nome}'}</code> <code>{'{coordinatore}'}</code> <code>{'{comune}'}</code> <code>{'{zona}'}</code> <code>{'{app}'}</code> <code>{'{link}'}</code>.</p>
      <form onSubmit={salva}>
        <Field label="Testo invito">
          <textarea rows={6} value={testo} onChange={(e) => setTesto(e.target.value)} />
        </Field>
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? 'Salvo…' : 'Salva'}</button>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => setTesto(INVITO_DEFAULT)}>Ripristina predefinito</button>
        </div>
      </form>
    </section>
  );
}
