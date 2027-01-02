import {
  Clock, Check, CheckCheck, Eye, Settings, CircleX, CircleCheck,
  ShieldCheck, Menu, House, Search, Plus, Bell, Siren, TriangleAlert, Landmark,
  Bookmark, Users, Send, Paperclip, Mic, Maximize2, X, MapPin,
  Calendar, User, Phone, Trash2, ChevronRight, ChevronDown, FileText, Image, Video,
  Archive, ArchiveRestore, Inbox, List, MessageSquare, RefreshCw, Download,
  Unplug, ArrowRightLeft, LockOpen, Radar, Pencil, Megaphone,
} from 'lucide-react';

export {
  ShieldCheck, Menu, House, Search, Plus, Bell, Siren, TriangleAlert, Landmark,
  Bookmark, Users, Send, Paperclip, Mic, Maximize2, X, MapPin,
  Calendar, User, Phone, Trash2, ChevronRight, ChevronDown, FileText, Eye, Image, Video, Clock, Settings, Check, CheckCheck,
  Archive, ArchiveRestore, Inbox, List, MessageSquare, RefreshCw, Download,
  Unplug, ArrowRightLeft, LockOpen, CircleCheck, CircleX, Radar, Pencil, Megaphone,
};

// Logo WhatsApp (lucide non lo include).
export function WhatsApp({ size = 20, ...p }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...p}>
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 1.67c2.2 0 4.27.86 5.82 2.42a8.2 8.2 0 0 1 2.41 5.82c0 4.54-3.7 8.24-8.24 8.24a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24zm-4.53 4.4c-.21 0-.56.08-.85.39-.29.31-1.11 1.09-1.11 2.65 0 1.56 1.14 3.07 1.3 3.28.16.21 2.23 3.4 5.4 4.64 2.63 1.04 3.17.83 3.74.78.57-.05 1.84-.75 2.1-1.48.26-.73.26-1.35.18-1.48-.08-.13-.29-.21-.6-.36-.31-.16-1.84-.91-2.12-1.01-.29-.11-.5-.16-.7.15-.21.31-.81 1.01-.99 1.22-.18.21-.37.24-.68.08-.31-.16-1.31-.48-2.5-1.54-.92-.82-1.54-1.84-1.72-2.15-.18-.31-.02-.48.13-.63.14-.14.31-.37.47-.55.15-.19.2-.31.31-.52.1-.21.05-.39-.03-.55-.08-.16-.7-1.69-.96-2.31-.25-.61-.51-.53-.7-.54-.18-.01-.39-.01-.6-.01z" />
    </svg>
  );
}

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
