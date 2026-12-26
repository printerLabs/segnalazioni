import {
  Clock, Check, CheckCheck, Eye, Settings, CircleX, CircleCheck,
  ShieldCheck, Menu, House, Search, Plus, Bell, Siren, TriangleAlert, Landmark,
  Bookmark, Users, Send, Paperclip, Mic, Maximize2, X, MapPin,
  Calendar, User, Phone, Trash2, ChevronRight, ChevronDown, FileText, Image, Video,
  Archive, ArchiveRestore, Inbox, List, MessageSquare, RefreshCw, Download,
} from 'lucide-react';

export {
  ShieldCheck, Menu, House, Search, Plus, Bell, Siren, TriangleAlert, Landmark,
  Bookmark, Users, Send, Paperclip, Mic, Maximize2, X, MapPin,
  Calendar, User, Phone, Trash2, ChevronRight, ChevronDown, FileText, Eye, Image, Video, Clock, Settings, Check, CheckCheck,
  Archive, ArchiveRestore, Inbox, List, MessageSquare, RefreshCw, Download,
};

// Icona scudo con tre persone (header, in alto a destra).
export function ShieldPeople({ size = 24, ...p }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <circle cx="12" cy="11" r="1.7" />
      <path d="M9.2 16a2.8 2.8 0 0 1 5.6 0" />
      <circle cx="7.4" cy="10" r="1.2" />
      <path d="M5.5 14.2a2 2 0 0 1 3.4 0" />
      <circle cx="16.6" cy="10" r="1.2" />
      <path d="M15.1 14.2a2 2 0 0 1 3.4 0" />
    </svg>
  );
}

// Icona e classe-colore per lo stato di lavorazione.
const STATO_ICONA = {
  in_attesa: Clock,
  accettato: Check,
  in_lavorazione: Settings,
  rifiutato: CircleX,
  chiuso: CircleCheck,
};
const STATO_LABEL = {
  in_attesa: 'In attesa',
  accettato: 'Confermato',
  in_lavorazione: 'In lavorazione',
  rifiutato: 'Rifiutata',
  chiuso: 'Chiusa',
};

// Stato effettivo: in attesa, accettazione (accettata/trasmessa), in lavorazione (SIPOL), chiusa.
function chiaveStato(stato, c) {
  if (!c) return stato;
  if (c.stato === 'chiuso') return 'chiuso';
  if (c.stato === 'rifiutato') return 'rifiutato';
  if (c.presaSipol) return 'in_lavorazione';
  if (c.accettataZona) return 'accettato';
  return c.stato;
}

export function StatoBadge({ stato, c, size = 16 }) {
  const chiave = chiaveStato(stato, c);
  if (!chiave) return null;
  const I = STATO_ICONA[chiave] || Clock;
  return (
    <span className={`stato stato-${chiave}`}>
      <I size={size} /> {STATO_LABEL[chiave] || chiave}
    </span>
  );
}

// Spunte di consegna: Inviato (una spunta), Recapitato/Visualizzato (doppia; blu se visto).
export function Consegna({ consegna, size = 15 }) {
  if (!consegna) return null;
  const I = consegna === 'inviato' ? Check : CheckCheck;
  const label = consegna === 'visualizzato' ? 'Visualizzato' : consegna === 'recapitato' ? 'Recapitato' : 'Inviato';
  return <span className={`consegna consegna-${consegna}`} title={label}><I size={size} /></span>;
}
