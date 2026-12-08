# Implementation backlog

Stato aggiornato al 14 settembre 2026. Una milestone è "completa" solo quando esiste
il codice, non quando esiste la migration.

## Milestone 0 — completa

- Documentazione di fondazione, invarianti di prodotto, modello dati, architettura
  delle regole e baseline di sicurezza.
- Template di ambiente e policy esplicita di revisione legale.
- `docs/master-prompt.md`: specifica di riferimento del prodotto.

## Milestone 1 — completa

- Scaffold Next.js/TypeScript/Tailwind/Prisma, migration riproducibili, quality gate.
- Autenticazione, organizzazioni, campagne, profilo candidato, RBAC di campagna,
  repository scopati e audit log append-only.
- Shell di dashboard responsive e test di isolamento fra tenant.

## Milestone 2 — elezioni e Rules Engine (quasi completa)

Fatto:

- Calendario legale: `P3M` e `P90D` sono termini distinti, con troncamento a fine
  mese, anni bisestili e termini che precedono l'evento.
- Costruttore del contesto di valutazione: superficie dichiarata e whitelistata,
  importi come stringhe decimali, dato assente che resta assente.
- Schemi tipizzati degli effetti; un `effectPayload` malformato rende la regola non
  valutabile invece di essere interpretato con indulgenza.
- Valutatore deterministico come funzione pura, con esito per regola
  (`MATCHED` / `NOT_MATCHED` / `NOT_EVALUABLE`), stato di conformita' e
  `readyToFile`.
- Servizio di valutazione persistente: rilievi, attivita' e scadenze generati e
  riconciliati fra un'esecuzione e l'altra, senza cancellare fatti storici e senza
  toccare i rilievi derogati.
- Provenienza di ogni esecuzione in `AuditLog`: ruleset, versione del valutatore,
  impronta del contesto ed esito regola per regola.
- Deroga professionale con motivazione, autore e data.
- Caricatore dei seed e 23 regole di bozza per Comunali e Politiche, con fonti
  normative, parametri versionati ed effetti completi. Il caricatore non attiva
  mai nulla.
- Lettura dello stato di conformita' ed endpoint `/compliance`.
- Anagrafica territoriale: gerarchia Regione/Provincia/Comune caricata da CSV,
  ricerca dei comuni per il wizard e collegamento della campagna al comune.
- Risolutore dei dati demografici: popolazione ed elettori iscritti risolti fra
  elezione e territorio dichiarando da quale fonte viene ciascun valore, con la
  fonte registrata nell'impronta della valutazione.

Da fare:

- Rule tester come interfaccia: il servizio `testRuleset` esiste e usa lo stesso
  valutatore del percorso di produzione, manca la pagina che lo espone. La console
  legale (verifica delle fonti e attivazione) e' stata costruita.
- Elettori iscritti nelle liste elettorali. L'anagrafica comunale e' caricata
  (7.896 comuni con popolazione residente, 734 sopra i 15.000 abitanti), quindi la
  soglia demografica e' calcolabile. I limiti di spesa no: sono parametrati agli
  elettori iscritti, che il file non contiene. Il dato va acquisito per singola
  consultazione con la propria fonte, nel wizard della Milestone 3.
- Verifica dell'anagrafica territoriale su fonte ufficiale: provenienza e data di
  rilevazione del file caricato non sono note, quindi nessun territorio e' marcato
  come verificato e la regola di sistema lo segnala.
- Anagrafica di `Election`: la campagna puo' collegarsi a un'elezione, ma non
  esiste ancora il percorso per crearla con le proprie date ufficiali.
- Tabella dedicata alla provenienza delle valutazioni, oggi registrata in
  `AuditLog`. Richiede una migration.
- `Campaign.proclamationDate`: il contesto dichiara il campo ma lo schema non ha la
  colonna, quindi le scadenze del rendiconto restano inerti. Richiede una migration
  e arriva con la Milestone 3.

## Milestone 3 — wizard e mandatario (completa)

- Questionario iniziale (`CampaignSetup`) con migration dedicata, piu'
  `Campaign.proclamationDate` e il regime del mandatario memorizzato insieme alle
  regole che lo hanno prodotto e al momento della determinazione.
- La determinazione del regime viene dalle regole, non dal codice: una regola lo
  dichiara con `determinesMandatary` e porta con se' la propria fonte. Il modulo
  si limita a raccogliere e a rifiutare di concludere quando le regole sono in
  conflitto, quando una non e' valutabile o quando nessuna si e' pronunciata.
- Le regole di determinazione leggono sia le dichiarazioni sia i fatti gia'
  registrati: un contributo di terzi incassato da chi si era dichiarato
  autofinanziato ribalta il regime subito.
- Rivalutazione automatica alla registrazione di un contributo. Se fallisce, il
  contributo resta comunque registrato e il chiamante lo viene a sapere.
- Anagrafica territoriale collegabile alla campagna, con ricerca dei comuni.
- Data di proclamazione: registrarla ricalcola le scadenze e produce il termine
  del rendiconto.
- Stato del wizard con i passaggi mancanti e chiusura dell'apertura campagna.
- Test end-to-end sul database reale: comune, questionario, ribaltamento del
  regime, rilievo bloccante, attivita', registro delle operazioni e termine a tre
  mesi calcolato sul giorno giusto.

Da fare in seguito:

- Invito di un mandatario non ancora registrato, che oggi fallisce con
  `INVITATION_DELIVERY_NOT_CONFIGURED` perche' manca il provider email.
- Generazione del documento di nomina: oggi esiste solo una bozza di template.
- Interfaccia del wizard: esistono i servizi e le rotte API, non le pagine.

## Milestone 4 — finance (quasi completa)

Fatto:

- `Donor` e `Supplier` come anagrafiche riutilizzabili, legate all'organizzazione
  che le compila. Prima erano tabelle comuni a tutti i clienti: l'elenco di chi
  finanzia un candidato sarebbe stato visibile agli altri.
- Aggregato per finanziatore e per anno solare, con l'autofinanziamento escluso
  dalle erogazioni di terzi.
- Tassonomia delle categorie di spesa, dichiarata come classificazione di
  prodotto e non come fonte normativa.
- Beni e servizi ricevuti, con il criterio di stima chiesto insieme al valore.
- Pagamenti distinti dalle spese: residuo e stato visibili, pagamento superiore
  all'importo rifiutato.
- Limite di spesa letto dalle regole attive senza scrivere nulla; quando non e'
  calcolabile la schermata dice perche'.
- Schermata finanziaria con riepilogo, barra di utilizzo del limite ed elenchi.

Da fare:

- `ExpenseAllocation`: ripartizione di una spesa fra piu' candidati, prevista nel
  modello ma senza servizi ne' interfaccia.
- Documentazione dei contributi societari come requisito operativo collegato al
  singolo contributo.
- Budget previsionale e simulazione "se confermo queste spese".
- Modifica e annullamento di una registrazione: oggi si inserisce soltanto.
- La rivalutazione delle regole parte in modo sincrono a ogni scrittura
  finanziaria e costa circa un secondo su database remoto. Va spostata su coda.

## Milestone 5–10

5. Documenti sicuri, analisi asincrona e verifica umana.
   - Dalla schermata Finanze: inserimento manuale oppure foto/caricamento di fattura o scontrino.
   - OCR e classificazione propongono i campi della spesa; l'utente li verifica prima della registrazione autorevole.
6. Import bancario, riconciliazione e porta del provider Open Banking.
7. Compliance inbox, trasparenza, privacy e timeline.
8. Report con snapshot, template PDF, fascicolo e tracciamento del deposito.
9. Assistente con citazione delle fonti e simulatore dell'operazione.
10. OpenAPI, bulk onboarding ed export, MFA, osservabilità, hardening di sicurezza e staging.

## Milestone 11 — commercializzazione: abbonamenti e back-office (parziale)

Fatto:

- Pagina pubblica con presentazione e listino, registrazione self-service e
  creazione implicita dell'organizzazione alla prima campagna.
- `Plan`, `Subscription`, `SubscriptionEvent` con migration; listino caricabile da
  `prisma/seeds/plans.json`.
- Prova gratuita aperta alla creazione dell'organizzazione, idempotente.
- Entitlement: lettura ed esportazione non si tolgono mai, in nessuno stato; un
  pagamento non riuscito concede un margine prima di fermare la scrittura; il
  limite di campagne del piano blocca l'apertura di nuove campagne senza bloccare
  la registrazione su quelle esistenti. Applicati alle scritture finanziarie, al
  questionario e all'apertura di campagne.
- `applyProviderEvent`: applicazione idempotente degli eventi del fornitore di
  pagamenti, per identificativo dell'evento.
- Ruolo `PLATFORM_ADMIN` separato dalle organizzazioni, assegnabile solo da riga
  di comando (`npm run admin:grant`), e back-office con elenco abbonati e stato.

Fatto dopo:

- Verifica dell'indirizzo email e reimpostazione della password, con token
  monouso di cui il database conserva solo l'impronta, durate diverse per tipo e
  risposte che non rivelano se un indirizzo sia registrato.
- Porta del provider email con adattatore di sviluppo che dichiara apertamente
  di non spedire, invece di fingere una consegna riuscita.

Da fare:

- Invalidare le sessioni aperte quando la password viene reimpostata. Oggi il
  token di sessione e' un JWT senza stato e resta valido fino alla scadenza (8
  ore): chi avesse gia' una sessione aperta la mantiene anche dopo il cambio.
  Richiede una lista di revoca o sessioni con stato.
- Limitazione della frequenza sulle richieste di reimpostazione: oggi nulla
  impedisce di inviarne molte di seguito.
- Autenticazione a due fattori.
- Collegamento del fornitore di pagamenti. Lo stato autorevole e i webhook
  idempotenti ci sono gia'; mancano l'adattatore, le chiavi e la pagina di
  pagamento. Richiede un account del fornitore.
- Autenticazione a due fattori.
- Esportazione dei dati: gli entitlement la garantiscono sempre, ma la funzione
  non esiste ancora. Finche' manca, la garanzia e' solo dichiarata.
- Impersonificazione di supporto, volutamente non costruita a meta': richiede
  motivazione, durata limitata, traccia nel registro e visibilita' all'utente.
- Pagina di gestione dell'abbonamento lato cliente.

## Console legale — fatta

- Elenco dei ruleset con stato e conteggio delle regole attive.
- Verifica delle fonti normative: registra autore, data e link al testo ufficiale.
- Attivazione delle singole regole e dell'intero ruleset, riservata al ruolo
  `PLATFORM_ADMIN`.
- Correzione dei parametri dalla console, con nota e unita' di misura. Il valore
  deve essere un numero leggibile dal motore di calcolo; modificarne uno gia'
  verificato azzera la verifica, perche' il numero cambiato non e' piu' quello
  che qualcuno aveva controllato.
- Verifica dei singoli parametri, con autore e data.
- Controlli di attivazione: almeno una regola attiva, ogni regola attiva collegata
  a una fonte verificata da una persona, condizioni valide per il motore, effetti
  completi, termini delle scadenze analizzabili, parametri citati dai calcoli
  presenti nel ruleset, numerici e verificati. La nota di revisione e'
  obbligatoria e resta agli atti.
- Un ruleset attivo non e' piu' modificabile: per cambiarlo si crea una nuova
  versione, e quella precedente viene marcata come superata.

## Decisioni bloccanti

- Approvazione di un revisore legale e fonti ufficiali prima di attivare i seed.
  Il percorso tecnico esiste ed e' presidiato dai controlli sopra; resta da
  compiere l'atto, che richiede di verificare i parametri sulle fonti ufficiali.
  Finche' non avviene, le campagne vedono "regime non ancora determinato".
- Scelta dei fornitori di hosting, database gestito, object storage, email, OCR/AI,
  antimalware, Open Banking e incasso pagamenti prima di abilitare gli adapter di
  produzione. Tutti devono offrire trattamento dei dati in UE e un accordo ex art. 28
  GDPR: la piattaforma tratta opinioni politiche, dati finanziari e documenti di identità.
- Politiche di hosting, backup, retention e risposta agli incidenti prima del rilascio.
