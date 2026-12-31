import { useEffect, useRef, useState } from 'react';
import { collection, doc, getDoc, query, where } from 'firebase/firestore';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { db } from '@shared/firebase.js';
import { useQuery } from '@shared/hooks.js';
import { Stato, Tabs } from '@shared/ui.jsx';

const FILTRI = { tutti: 'Tutti', aperti: 'Aperti', chiuso: 'Chiusi' };

// Centro di default (Desenzano del Garda) se non ci sono punti.
const CENTRO = [45.4686, 10.5353];

const SHIELD = '<svg class="rpin-shield" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 4 5.5v5.2c0 4.9 3.4 8.2 8 9.3 4.6-1.1 8-4.4 8-9.3V5.5z"/></svg>';

// Stato del punto: chiuso (verde), in corso (presa in carico, radar rosso), rifiutato (rosso), aperto (giallo, radar).
function statoPunto(c) {
  if (c.stato === 'chiuso') return 'chiuso';
  if (c.stato === 'rifiutato') return 'rifiutato';
  if (c.presaSipol) return 'corso';
  return 'aperto';
}

function iconaPunto(stato) {
  const pulse = stato === 'aperto' || stato === 'corso' ? ' pulse' : '';
  return L.divIcon({
    className: '',
    html: `<div class="rpin rpin-${stato}${pulse}"><span class="rpin-ring"></span>${SHIELD}</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}

// Geocodifica un indirizzo (OpenStreetMap, lato browser dell'operatore).
async function geocodifica(q) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
    const j = await r.json();
    if (j && j[0]) return { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon) };
  } catch { /* ignora */ }
  return null;
}

export function Radar({ onApri }) {
  const [filtro, setFiltro] = useState('aperti');
  const [extra, setExtra] = useState({}); // uid -> {lat,lng} | null  (da "Proteggi il tuo luogo")
  const avviatiRef = useRef(new Set()); // uid già in elaborazione (evita richieste doppie)
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'comunicazioni'), where('trasmessaSipol', '==', true)),
    []
  );

  // Coordinate di un task: usa quelle inserite nel task; altrimenti quelle dell'indirizzo
  // salvato dall'utente in "Proteggi il tuo luogo" (luogoProtetto). Se il luogo protetto
  // è stato salvato senza coordinate, si geocodifica l'indirizzo (via/numero + comune).
  useEffect(() => {
    const mancanti = [...new Set(docs.filter((c) => c.coordinate?.lat == null && c.uid).map((c) => c.uid))];
    mancanti.forEach(async (uid) => {
      if (avviatiRef.current.has(uid)) return;
      avviatiRef.current.add(uid);
      try {
        const s = await getDoc(doc(db, 'users', uid));
        const lp = s.data()?.luogoProtetto;
        let co = null;
        if (lp?.lat != null) co = { lat: lp.lat, lng: lp.lng };
        else if (lp?.via) co = await geocodifica([lp.via, lp.numero, lp.comune, 'Italia'].filter(Boolean).join(' '));
        setExtra((p) => ({ ...p, [uid]: co }));
      } catch {
        setExtra((p) => ({ ...p, [uid]: null }));
      }
    });
  }, [docs]); // eslint-disable-line react-hooks/exhaustive-deps

  const punti = docs
    .map((c) => {
      const co = c.coordinate?.lat != null ? c.coordinate : extra[c.uid];
      return co ? { c, lat: co.lat, lng: co.lng } : null;
    })
    .filter(Boolean)
    .filter(({ c }) => filtro === 'tutti' || (filtro === 'chiuso' ? c.stato === 'chiuso' : c.stato !== 'chiuso'));

  // Inizializza la mappa una sola volta.
  useEffect(() => {
    if (mapRef.current || !elRef.current) return;
    const map = L.map(elRef.current, { center: CENTRO, zoom: 12 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© OpenStreetMap',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  // Ridisegna i marker quando cambiano punti/filtro.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const coords = [];
    for (const { c, lat, lng } of punti) {
      const m = L.marker([lat, lng], { icon: iconaPunto(statoPunto(c)) });
      m.bindTooltip(`${c.evento || 'Segnalazione'} · id ${c.numero ?? '…'}`);
      m.on('click', () => onApri(c));
      m.addTo(layer);
      coords.push([lat, lng]);
    }
    if (coords.length) map.fitBounds(coords, { padding: [40, 40], maxZoom: 15 });
    setTimeout(() => map.invalidateSize(), 50);
  }, [punti.length, filtro]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Tabs tabs={FILTRI} value={filtro} onChange={setFiltro} />
      <Stato loading={loading} error={error} vuoto={!loading && !punti.length}>Nessuna segnalazione da mostrare sulla mappa.</Stato>
      <div ref={elRef} className="radar-map" />
      <p className="muted small">Tocca un punto per aprire la segnalazione. I task senza coordinate GPS usano l’indirizzo di “Proteggi il tuo luogo” dell’utente.</p>
    </>
  );
}
