// Identificativo del dispositivo, generato una volta e conservato nel browser.
// Serve a legare l'account al primo telefono che accede.
export function deviceId() {
  const k = 'segnalazioni_device_id';
  let v = localStorage.getItem(k);
  if (!v) {
    v = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(k, v);
  }
  return v;
}
