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

// Legge il luogo protetto dell'utente: coordinate salvate o, in mancanza, geocodifica l'indirizzo.
async function coordLuogoProtetto(uid) {
  try {
    const s = await getDoc(doc(db, 'users', uid));
    const lp = s.data()?.luogoProtetto;
    if (lp?.lat != null) return { lat: Number(lp.lat), lng: Number(lp.lng) };
    if (lp?.via) return await geocodifica([lp.via, lp.numero, lp.comune, 'Italia'].filter(Boolean).join(' '));
  } catch { /* lettura negata o rete: si prova l'indirizzo del task */ }
  return null;
}

export function Radar({ onApri }) {
  const [filtro, setFiltro] = useState('aperti');
  const [coords, setCoords] = useState({}); // taskId -> {lat,lng} | null
  const lpRef = useRef({}); // uid -> {lat,lng} | null  (cache luogo protetto)
  const runRef = useRef(false);
  const [tick, bump] = useState(0);
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  const { docs, loading, error } = useQuery(
    () => query(collection(db, 'comunicazioni'), where('trasmessaSipol', '==', true)),
    []
  );

  // Coordinate di un task, in ordine: 1) quelle inserite nel task (GPS);
  // 2) il luogo protetto dell'utente; 3) l'indirizzo scritto nel task (via/civico + comune).
  // Elaborazione sequenziale per rispettare il limite di Nominatim (~1 richiesta/secondo).
  useEffect(() => {
    if (runRef.current) return;
    const pend = docs.filter((c) => c.coordinate?.lat == null && coords[c.id] === undefined);
    if (!pend.length) return;
    runRef.current = true;
    let stop = false;
    (async () => {
      for (const c of pend) {
        if (stop) break;
        let co = null;
        if (c.uid) {
          if (lpRef.current[c.uid] === undefined) { lpRef.current[c.uid] = await coordLuogoProtetto(c.uid); await new Promise((r) => setTimeout(r, 300)); }
          co = lpRef.current[c.uid];
        }
        if (!co && (c.indirizzo || c.comuneNome)) {
          co = await geocodifica([c.indirizzo, c.comuneNome, 'Italia'].filter(Boolean).join(', '));
          await new Promise((r) => setTimeout(r, 1100));
        }
        if (!stop) setCoords((p) => ({ ...p, [c.id]: co }));
      }
      runRef.current = false;
      if (!stop) bump((n) => n + 1); // elabora eventuali task arrivati nel frattempo
    })();
    return () => { stop = true; };
  }, [docs, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const match = (c) => filtro === 'tutti' || (filtro === 'chiuso' ? c.stato === 'chiuso' : c.stato !== 'chiuso');
  const punti = docs
    .filter(match)
    .map((c) => {
      const co = c.coordinate?.lat != null ? c.coordinate : coords[c.id];
      if (!co) return null;
      const lat = Number(co.lat);
      const lng = Number(co.lng);
      return Number.isFinite(lat) && Number.isFinite(lng) ? { c, lat, lng } : null;
    })
    .filter(Boolean);
  const totali = docs.filter(match).length;
  const senzaPos = totali - punti.length;
  const inRicerca = docs.some((c) => match(c) && c.coordinate?.lat == null && coords[c.id] === undefined);
  const sig = punti.map((p) => `${p.c.id}:${p.lat.toFixed(5)},${p.lng.toFixed(5)}:${statoPunto(p.c)}`).join('|');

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
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Tabs tabs={FILTRI} value={filtro} onChange={setFiltro} />
      <div className="small muted" style={{ margin: '.2rem 0 .4rem' }}>
        {punti.length} {punti.length === 1 ? 'punto' : 'punti'} sulla mappa
        {inRicerca ? ' · ricerca posizioni in corso…' : senzaPos > 0 ? ` · ${senzaPos} senza posizione` : ''}
      </div>
      <Stato loading={loading} error={error} vuoto={!loading && !totali}>Nessuna segnalazione.</Stato>
      <div ref={elRef} className="radar-map" />
      <p className="muted small">Tocca un punto per aprire la segnalazione. Posizione: coordinate GPS del task → luogo protetto dell’utente → indirizzo scritto nel task. «Senza posizione» = nessuna delle tre disponibile.</p>
    </>
  );
}
