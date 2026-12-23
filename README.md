# Segnalazioni

Quattro web app PWA su un unico progetto Firebase (Auth, Firestore, Storage, Cloud Functions, Cloud Messaging, Hosting).

| App | Cartella | Ruolo ammesso | Cosa fa |
|---|---|---|---|
| Utenti | `src/apps/utenti` | `utente` | Accesso via SMS (numero di cellulare), invio comunicazioni con allegati, home con comunicazioni prese in carico e stato delle proprie |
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
2. La configurazione web e la chiave VAPID sono già in `.env`.
3. Deploy automatico con GitHub Actions (`.github/workflows/deploy.yml`): a ogni push su `main` vengono pubblicati regole, functions e i 4 siti (creati al primo giro se mancano). Serve il secret `FIREBASE_SERVICE_ACCOUNT` nel repository: il JSON di una chiave dell'account di servizio con permessi di deploy sul progetto.
4. Primo super admin: Actions > "Crea super admin" > Run workflow, con la propria email. Poi nell'app admin usare "Password dimenticata?" per scegliere la password.
5. Liste: Actions > "Importa liste Italia" > Run workflow carica regioni, province e comuni (ISTAT, 01/01/2020). Le zone si inseriscono dall'app admin.
6. In alternativa, dal proprio computer: `firebase login`, `npm run deploy`, e `node scripts/crea-admin.js email password` dentro `functions` con `GOOGLE_APPLICATION_CREDENTIALS` impostata.
7. Entrare nell'app admin, creare le zone e l'utenza della stazione operativa.

## Sviluppo

```bash
npm run dev:utenti        # http://localhost:5173
npm run dev:responsabili  # http://localhost:5174
npm run dev:stazione      # http://localhost:5175
npm run dev:admin         # http://localhost:5176
```

## Registrazione e accesso utenti

Registrazione fatta dal responsabile; accesso con il solo numero.

1. Il **responsabile** apre **Utenti** > *Registra un utente* e inserisce nome, cognome e numero. Regione/provincia/comune/zona vengono presi dalla sua utenza (Cloud Function `registraUtente`).
2. L'**utente** apre l'app, digita il suo numero e preme **Accedi** (`accediConNumero`): nessun SMS, nessuna password.
3. Al primo accesso l'account viene legato a quel dispositivo (`deviceId`). Un altro telefono che digita lo stesso numero è rifiutato.
4. Dopo l'accesso l'utente completa, se vuole, età e foto avatar. Nome, cognome, telefono e zona sono già impostati dal responsabile.

**Niente pulsante Esci per l'utente.** Il responsabile, da **Utenti**, può *Disconnettere* un utente, *Sbloccare il dispositivo* (cambio telefono) o *Cambiare numero*; ognuna di queste azioni chiude le sessioni attive dell'utente.

> Sicurezza: l'accesso col solo numero non verifica il possesso del numero. La difesa è il legame con il primo dispositivo più la registrazione controllata dal responsabile.

## Accesso (staff)

- **Utenti**: login via SMS. L'utente inserisce il numero di cellulare, riceve un codice, lo digita. Al primo accesso completa nome, cognome, età e zona. Nessuna email, nessuna password.
- **Staff** (responsabili, stazione, super admin): email e password, utenze create da chi di competenza.

Nella console va attivato **Authentication > Sign-in method > Numero di telefono**. Per contenere i costi e gli abusi: **Impostazioni SMS > Criteri per regione** limitati all'Italia, e un budget di avviso sul conto di fatturazione. Costo SMS: circa 0,05 $ l'uno, primi 10 al giorno gratis.

## Notifiche push

Ogni utente le attiva dalla pagina Account ("Attiva notifiche"). Su iPhone la PWA va prima aggiunta alla schermata Home.

| Evento | Destinatari |
|---|---|
| Nuova comunicazione | Responsabili della zona |
| Trasmessa | Autore, stazione operativa |
| Rifiutata | Autore |
| Presa in carico | Autore, tutti gli altri utenti |
| Chiusa | Autore |
