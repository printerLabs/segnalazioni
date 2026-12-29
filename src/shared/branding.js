// Marchio dell'app: il nome specifico di ciascuna app (SIPOL, SIPOL MSR, ...).
export const APP_NOME = __APP__.name;
export const STAZIONE_NOME = 'SIPOL'; // nome della stazione operativa (riferimento nelle chat)

// URL pubblico dell'app utente (per inviti via WhatsApp/SMS).
export const APP_USER_URL = 'https://assopol-b5c5c.web.app';

// Testo predefinito dell'invito SMS/WhatsApp. Segnaposto: {nome} {coordinatore} {app} {link}.
export const INVITO_DEFAULT = "Ciao {nome}, sono {coordinatore} della tua zona. Ti invito a salvare l'app {app} sul telefono e ad accedere con il tuo numero di cellulare. Apri qui: {link}";

// Notifica di benvenuto al primo accesso (gestibile da admin). Segnaposto: {nome} {app}.
export const BENVENUTO_TITOLO_DEFAULT = 'Benvenuto';
export const BENVENUTO_DEFAULT = "Ciao {nome}, benvenuto su {app}. Da qui puoi inviare segnalazioni alla tua zona e seguirne lo stato.";

// Compatibilità con i componenti esistenti.
export const HEADER_TESTO = APP_NOME;
export const FOOTER_TESTO = APP_NOME;
