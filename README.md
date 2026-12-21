# Segnalazioni

Quattro web app PWA su un unico progetto Firebase (Auth, Firestore, Storage, Cloud Functions, Cloud Messaging, Hosting).

| App | Cartella | Ruolo ammesso | Cosa fa |
|---|---|---|---|
| Utenti | `src/apps/utenti` | `utente` | Registrazione, invio comunicazioni con allegati, home con comunicazioni prese in carico e stato delle proprie |
| Responsabili | `src/apps/responsabili` | `responsabile` | Vede messaggi e utenti della propria zona; segna visto, trasmette alla stazione o rifiuta con motivazione |
| Stazione operativa | `src/apps/stazione` | `stazione` | Prende in carico e chiude le comunicazioni trasmesse; crea le utenze dei responsabili |
| Super admin | `src/apps/admin` | `admin` | CRUD di tutte le utenze e delle liste regione / provincia / comune / zona |

Il codice comune è in `src/shared`. L'app da avviare o compilare si sceglie con `--mode`.

## Flusso di una comunicazione

1. L'utente invia: `statoResponsabile = inviato`.
2. Il responsabile della zona la apre (`visto`), poi la trasmette (`trasmesso`, `statoStazione = nuova`) oppure la rifiuta (`rifiutato` + motivo).
3. La stazione operativa la prende in carico (`presa_in_carico`) e poi la chiude (`chiusa` + breve descrizione).
4. Dalla presa in carico la Cloud Function scrive una copia in `pubbliche/{id}` senza autore: è quella che vedono gli altri utenti.

## Dati

- `users/{uid}`: nome, cognome, eta, telefono, email, role, regione/provincia/comune/zona (id + nome), fcmTokens.
- `liste/{id}`: `{ tipo: regione|provincia|comune|zona, nome, parentId }`.
- `comunicazioni/{id}`: uid, testo, allegati, zona, statoResponsabile, motivoRifiuto, statoStazione, notaStazione, createdAt.
- `pubbliche/{id}`: copia senza dati personali.
- Storage: `allegati/{idComunicazione}/{file}` (immagini, audio, video, max 50 MB).

Ruolo e zona del responsabile sono custom claims del token: le regole (`firestore.rules`) li leggono da lì.

## Configurazione

Serve il piano **Blaze** (Cloud Functions).

1. Console Firebase: attivare Authentication (Email/Password), Firestore, Storage, Cloud Messaging.
2. Creare un'app web e copiare la configurazione in `.env.local` (modello: `.env.example`). La chiave VAPID è in Impostazioni progetto > Cloud Messaging > Certificati Web push.
3. Creare 4 siti in Hosting e collegarli ai target:

```bash
npm install
npm --prefix functions install
firebase login
firebase use --add
firebase hosting:sites:create MIO-PROGETTO-utenti
firebase hosting:sites:create MIO-PROGETTO-responsabili
firebase hosting:sites:create MIO-PROGETTO-stazione
firebase hosting:sites:create MIO-PROGETTO-admin
firebase target:apply hosting utenti MIO-PROGETTO-utenti
firebase target:apply hosting responsabili MIO-PROGETTO-responsabili
firebase target:apply hosting stazione MIO-PROGETTO-stazione
firebase target:apply hosting admin MIO-PROGETTO-admin
```

4. Deploy di tutto (regole, functions, 4 siti):

```bash
npm run deploy
```

5. Creare il primo super admin (chiave: Impostazioni progetto > Account di servizio > Genera nuova chiave privata; non va messa nel repository):

```bash
cd functions
GOOGLE_APPLICATION_CREDENTIALS=/percorso/serviceAccount.json node scripts/crea-admin.js admin@esempio.it PASSWORD
```

6. Entrare nell'app admin, creare le liste e l'utenza della stazione operativa.

## Sviluppo

```bash
npm run dev:utenti        # http://localhost:5173
npm run dev:responsabili  # http://localhost:5174
npm run dev:stazione      # http://localhost:5175
npm run dev:admin         # http://localhost:5176
```

## Notifiche push

Ogni utente le attiva dalla pagina Account ("Attiva notifiche"). Su iPhone la PWA va prima aggiunta alla schermata Home.

| Evento | Destinatari |
|---|---|
| Nuova comunicazione | Responsabili della zona |
| Trasmessa | Autore, stazione operativa |
| Rifiutata | Autore |
| Presa in carico | Autore, tutti gli altri utenti |
| Chiusa | Autore |
