import {
  Clock, Check, CheckCheck, Eye, Settings, CircleX, CircleCheck,
  ShieldCheck, Menu, House, Search, Plus, Bell, Siren, TriangleAlert, Landmark,
  Bookmark, Users, Send, Paperclip, Mic, Maximize2, X, MapPin,
  Calendar, User, Phone, Trash2, ChevronRight, ChevronDown, FileText, Image, Video,
  Archive, ArchiveRestore, Inbox, List, MessageSquare,
} from 'lucide-react';

export {
  ShieldCheck, Menu, House, Search, Plus, Bell, Siren, TriangleAlert, Landmark,
  Bookmark, Users, Send, Paperclip, Mic, Maximize2, X, MapPin,
  Calendar, User, Phone, Trash2, ChevronRight, ChevronDown, FileText, Eye, Image, Video, Clock, Settings, Check, CheckCheck,
  Archive, ArchiveRestore, Inbox, List, MessageSquare,
};

// Icona e classe-colore per lo stato di lavorazione.
const STATO_ICONA = {
  in_attesa: Clock,
  accettato: Check,
  trasmesso: Send,
  in_lavorazione: Settings,
  rifiutato: CircleX,
  chiuso: CircleCheck,
};
const STATO_LABEL = {
  in_attesa: 'In attesa',
  accettato: 'Accettata',
  trasmesso: 'Trasmessa',
  in_lavorazione: 'In lavorazione',
  rifiutato: 'Rifiutata',
  chiuso: 'Chiusa',
};

// Stato effettivo mostrato: accettata dal responsabile, trasmessa a SIPOL, presa in carico.
function chiaveStato(stato, c) {
  if (!c) return stato;
  if (c.stato === 'chiuso') return 'chiuso';
  if (c.stato === 'rifiutato') return 'rifiutato';
  if (c.presaSipol) return 'in_lavorazione';
  if (c.trasmessaSipol) return 'trasmesso';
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
