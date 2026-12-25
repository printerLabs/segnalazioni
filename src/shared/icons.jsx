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
  in_lavorazione: Settings,
  rifiutato: CircleX,
  chiuso: CircleCheck,
};
const STATO_LABEL = {
  in_attesa: 'In attesa',
  in_lavorazione: 'In Lavorazione',
  rifiutato: 'Rifiutato',
  chiuso: 'Chiuso',
};

export function StatoBadge({ stato, size = 16 }) {
  if (!stato) return null;
  const I = STATO_ICONA[stato] || Clock;
  return (
    <span className={`stato stato-${stato}`}>
      <I size={size} /> {STATO_LABEL[stato] || stato}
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
