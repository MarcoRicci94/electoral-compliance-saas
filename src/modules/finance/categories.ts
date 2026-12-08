/**
 * Categorie di spesa elettorale.
 *
 * Servono a classificare una spesa al momento in cui viene registrata, cosi' che
 * il rendiconto finale non debba essere ricostruito a posteriori.
 *
 * Due avvertenze che il codice deve rendere evidenti.
 *
 * Questa non e' una fonte normativa: e' una classificazione di prodotto,
 * ricavata dalla ricognizione preliminare e non ancora verificata. Non produce
 * da sola alcun obbligo e non decide nulla. Le decisioni restano nel Rules
 * Engine, dove ogni regola porta la propria fonte.
 *
 * `relevantForLimit` indica se la categoria concorre, in linea di massima, al
 * limite di spesa. E' un valore proposto all'utente, non una determinazione:
 * l'importo effettivamente rilevante resta un campo della singola spesa, che
 * l'utente puo' correggere, perche' la stessa categoria puo' comportarsi
 * diversamente a seconda del caso concreto.
 */

export type ExpenseCategory = {
  code: string;
  label: string;
  description: string;
  relevantForLimit: boolean;
};

export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  {
    code: "PROPAGANDA_STAMPA",
    label: "Materiale di propaganda stampato",
    description: "Manifesti, volantini, brochure, santini, stampa e affissione.",
    relevantForLimit: true
  },
  {
    code: "PROPAGANDA_DIGITALE",
    label: "Propaganda digitale e social",
    description: "Inserzioni su social network, motori di ricerca, sito web, newsletter.",
    relevantForLimit: true
  },
  {
    code: "PROPAGANDA_RADIO_TV",
    label: "Propaganda radiotelevisiva e stampa periodica",
    description: "Spazi su emittenti radiofoniche e televisive, quotidiani e periodici.",
    relevantForLimit: true
  },
  {
    code: "MANIFESTAZIONI",
    label: "Manifestazioni ed eventi",
    description: "Sale, palchi, service audio e luci, allestimenti, catering, convegni.",
    relevantForLimit: true
  },
  {
    code: "PRESENTAZIONE_CANDIDATURA",
    label: "Presentazione della candidatura",
    description: "Autenticazioni, bolli, stampati e adempimenti per il deposito della lista.",
    relevantForLimit: true
  },
  {
    code: "PERSONALE",
    label: "Personale e collaboratori",
    description: "Compensi a collaboratori, consulenti, personale della campagna.",
    relevantForLimit: true
  },
  {
    code: "SEDI",
    label: "Sedi e comitati elettorali",
    description: "Affitto locali, utenze, allestimento del comitato.",
    relevantForLimit: true
  },
  {
    code: "VIAGGI",
    label: "Viaggi e trasferte",
    description: "Trasporti, carburante, pedaggi, ospitalita' legata alla campagna.",
    relevantForLimit: true
  },
  {
    code: "TELEFONIA_POSTALI",
    label: "Telefonia, postali e spedizioni",
    description: "Traffico telefonico, invii postali, corrieri.",
    relevantForLimit: true
  },
  {
    code: "SERVIZI_PROFESSIONALI",
    label: "Servizi professionali",
    description: "Consulenze legali, contabili, grafiche, fotografiche, di comunicazione.",
    relevantForLimit: true
  },
  {
    code: "ONERI_FINANZIARI",
    label: "Oneri finanziari e bancari",
    description: "Spese del conto dedicato, commissioni, interessi.",
    relevantForLimit: false
  },
  {
    code: "ALTRO",
    label: "Altro",
    description: "Spesa che non rientra nelle categorie precedenti. Indicare la descrizione.",
    relevantForLimit: true
  }
];

const byCode = new Map(EXPENSE_CATEGORIES.map((category) => [category.code, category]));

export function findExpenseCategory(code: string): ExpenseCategory | undefined {
  return byCode.get(code);
}

export function isExpenseCategory(code: string): boolean {
  return byCode.has(code);
}

export const EXPENSE_CATEGORY_CODES = EXPENSE_CATEGORIES.map((category) => category.code);
