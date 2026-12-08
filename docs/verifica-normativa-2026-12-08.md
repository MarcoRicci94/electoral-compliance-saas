# Verifica normativa dell'8 dicembre 2026 — Comunali

**Chi ha verificato:** l'assistente Claude, non un avvocato. La revisione e'
registrata nel sistema con l'utenza di servizio `verifica-automatica@conforme.local`,
perche' il registro dica chi ha davvero fatto il riscontro invece di attribuirlo
a una persona.

## Fonti consultate

| Fonte                                                       | Esito                                                                                                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Normattiva, L. 96/2012                                      | **Non leggibile.** La pagina restituisce solo l'art. 1 (abrogato dal D.L. 149/2013); l'art. 13 non compare.                           |
| Gazzetta Ufficiale, PDF della G.U. 9 luglio 2012 n. 158     | **Non leggibile.** Testo compresso, non estraibile.                                                                                   |
| Ragioneria Generale dello Stato (MEF), PDF della L. 96/2012 | **Non leggibile.** Flussi compressi.                                                                                                  |
| edizionieuropee.it, testo consolidato della L. 96/2012      | **Letto per intero.** Art. 13 completo, con le note sulle modifiche (D.L. 149/2013 conv. L. 13/2014; D.L. 91/2014 conv. L. 116/2014). |
| Comune di Comacchio, pagina sulle amministrative 2026       | Letta. Conferma la prima fascia.                                                                                                      |
| Comune di Arezzo, pagina sugli adempimenti                  | Letta. Conferma la prima fascia.                                                                                                      |

Il testo normativo non e' stato letto su una fonte ufficiale primaria: Normattiva
e la Gazzetta Ufficiale non si sono lasciate leggere. Il riscontro si fonda su un
testo consolidato di un editore privato, corroborato per la prima fascia da due
amministrazioni comunali. **Prima di usare il prodotto con clienti paganti questo
riscontro va rifatto da un professionista su fonte ufficiale.**

## Riscontrato e attivato

- Soglia di applicazione: comuni oltre **15.000 abitanti** (art. 13 co. 6).
  Misurata su **abitanti**.
- Fasce demografiche: 15.001–100.000, 100.001–500.000, oltre 500.000, misurate su
  **abitanti**.
- Limiti del candidato **sindaco** (art. 13 co. 1–3): 25.000 € + 1 € ·
  125.000 € + 1 € · 250.000 € + 0,90 €, per ogni cittadino **iscritto nelle liste
  elettorali**.
- Limiti del candidato **consigliere** (art. 13 co. 4): 5.000 € · 12.500 € ·
  25.000 €, tutti + 0,05 € per iscritto.
- Eccezione al mandatario: chi spende **meno di 2.500 €** avvalendosi
  **unicamente di denaro proprio** (art. 13 co. 6 lett. a), fermo l'obbligo di
  rendiconto.
- Termine di **tre mesi dalla proclamazione** per il rendiconto al Collegio
  regionale di garanzia elettorale.
- L'art. 13 **non contiene** clausole di rivalutazione degli importi con decreto
  ministeriale: gli importi sono fissi nei commi 1–5.

Un errore che la verifica ha escluso: la quota variabile si calcola sugli
**iscritti nelle liste elettorali**, non sui residenti. Le fasce invece si
misurano sugli **abitanti**. Erano gia' modellate cosi'.

## Non attivato

| Regola                                      | Perche'                                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `IT-COM-DOC-CORP-001`                       | Documentazione dei contributi societari: deriva dal Vademecum COREGE, non riscontrato in questa verifica. |
| `IT-COM-INKIND-001`                         | Valorizzazione dei beni ricevuti: stessa ragione.                                                         |
| `IT-TRANS-CV-001`                           | Curriculum e casellario (L. 3/2019): non riscontrato.                                                     |
| parametro `donorAnnualDeclarationThreshold` | Soglia di 3.000 € (L. 659/1981 art. 4): non riscontrata. Resta non verificato.                            |
| ruleset **Politiche**                       | Interamente in bozza: la L. 515/1993 non e' stata verificata.                                             |

## Lacuna nota

L'art. 13 co. 7 prevede un **secondo termine**: la trasmissione al presidente del
consiglio comunale **entro tre mesi dalla data delle elezioni**, che decorre da un
evento diverso dalla proclamazione. Il prodotto modella solo il termine verso il
Collegio. Vanno modellati entrambi.
