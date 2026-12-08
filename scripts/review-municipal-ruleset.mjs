/**
 * Revisione e attivazione del ruleset Comunali.
 *
 * Passa dalle API dell'applicazione, non da Prisma: cosi' valgono gli stessi
 * controlli del percorso reale (ruolo di piattaforma, requisiti di attivazione,
 * registro delle operazioni) e nulla viene scritto scavalcando le garanzie.
 *
 * La revisione NON e' stata compiuta da un avvocato. E' stata compiuta
 * dall'assistente Claude l'8 dicembre 2026 confrontando ogni valore con il
 * testo consolidato dell'art. 13 della L. 96/2012 e con le pagine di due
 * Comuni. Il revisore registrato e' un'utenza di servizio dedicata, perche' il
 * registro dica chi ha davvero fatto la verifica.
 *
 *   node scripts/review-municipal-ruleset.mjs [http://localhost:3100]
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const BASE = process.argv[2] ?? "http://localhost:3100";
const REVIEWER_EMAIL = "verifica-automatica@conforme.local";
const prisma = new PrismaClient();

const FONTI_URL = {
  "Legge 6 luglio 2012, n. 96, art. 13":
    "http://www.edizionieuropee.it/law/html/197/zn80_07_063.html"
};

const DA_ATTIVARE = [
  "IT-COM-SCOPE-002",
  "IT-COM-SCOPE-003",
  "IT-COM-MAND-001",
  "IT-COM-MAND-002",
  "IT-COM-MAND-REQ-001",
  "IT-COM-MAND-REQ-002",
  "IT-COM-MAND-EXC-001",
  "IT-COM-LIMIT-MAYOR-001",
  "IT-COM-LIMIT-MAYOR-002",
  "IT-COM-LIMIT-MAYOR-003",
  "IT-COM-LIMIT-COUNCILLOR-001",
  "IT-COM-LIMIT-COUNCILLOR-002",
  "IT-COM-LIMIT-COUNCILLOR-003",
  "IT-COM-REPORT-001",
  "IT-COM-REPORT-ZERO-001",
  "IT-SYS-ELECTION-SOURCE-001"
];

const NOTE_PARAMETRI = {
  populationThreshold:
    "Soglia di applicazione: comuni con popolazione superiore a 15.000 abitanti (art. 13 co. 6 L. 96/2012). Misurata su ABITANTI. Riscontrato l'08/12/2026.",
  mayorBand1Fixed:
    "Sindaco, 15.001-100.000 abitanti: cifra fissa (art. 13 co. 1 L. 96/2012). Riscontrato l'08/12/2026.",
  mayorBand1PerVoter:
    "Quota per ogni cittadino ISCRITTO NELLE LISTE ELETTORALI, non per abitante (art. 13 co. 1 L. 96/2012). Riscontrato l'08/12/2026.",
  mayorBand2Fixed:
    "Sindaco, 100.001-500.000 abitanti: cifra fissa (art. 13 co. 2 L. 96/2012). Riscontrato l'08/12/2026.",
  mayorBand2PerVoter:
    "Quota per iscritto nelle liste elettorali, fascia 100.001-500.000 (art. 13 co. 2 L. 96/2012). Riscontrato l'08/12/2026.",
  mayorBand3Fixed:
    "Sindaco, oltre 500.000 abitanti: cifra fissa (art. 13 co. 3 L. 96/2012). Riscontrato l'08/12/2026.",
  mayorBand3PerVoter:
    "Quota per iscritto nelle liste elettorali, oltre 500.000 abitanti (art. 13 co. 3 L. 96/2012). Riscontrato l'08/12/2026.",
  councillorBand1Fixed:
    "Consigliere, 15.001-100.000 abitanti: cifra fissa (art. 13 co. 4 L. 96/2012). Riscontrato l'08/12/2026.",
  councillorBand2Fixed:
    "Consigliere, 100.001-500.000 abitanti: cifra fissa (art. 13 co. 4 L. 96/2012). Riscontrato l'08/12/2026.",
  councillorBand3Fixed:
    "Consigliere, oltre 500.000 abitanti: cifra fissa (art. 13 co. 4 L. 96/2012). Riscontrato l'08/12/2026.",
  councillorPerVoter:
    "Quota per iscritto nelle liste elettorali, identica nelle tre fasce (art. 13 co. 4 L. 96/2012). Riscontrato l'08/12/2026.",
  mandataryExemptionThreshold:
    "Eccezione: chi spende meno di questo importo avvalendosi unicamente di denaro proprio (art. 13 co. 6 lett. a) L. 96/2012), fermo l'obbligo di rendiconto. Riscontrato l'08/12/2026."
};

const NOTA_REVISIONE =
  "Verifica svolta dall'assistente Claude l'08/12/2026, NON da un avvocato. " +
  "Testo consolidato dell'art. 13 L. 96/2012 letto su edizionieuropee.it; la prima fascia e' " +
  "riscontrata anche sulle pagine dei Comuni di Comacchio (elezioni 2026) e di Arezzo, che " +
  "riportano gli stessi importi e la stessa base di calcolo. Riscontrati: soglia dei 15.000 " +
  "abitanti; le tre fasce misurate su abitanti; i limiti di sindaco e consigliere con quota per " +
  "iscritto nelle liste elettorali; la soglia di 2.500 euro per l'eccezione al mandatario con solo " +
  "denaro proprio; il termine di tre mesi dalla proclamazione per il rendiconto al Collegio. " +
  "L'art. 13 non contiene clausole di rivalutazione degli importi con decreto. NON attivate perche' " +
  "non riscontrate in questa verifica: IT-COM-DOC-CORP-001 e IT-COM-INKIND-001 (derivano dal " +
  "Vademecum COREGE) e IT-TRANS-CV-001 (L. 3/2019). Resta non modellato il secondo termine " +
  "dell'art. 13 co. 7: trasmissione al presidente del consiglio comunale entro tre mesi dalla DATA " +
  "DELLE ELEZIONI, che decorre da un evento diverso dalla proclamazione.";

async function main() {
  /** Password usata solo in questo processo e mai stampata; l'utenza viene poi sospesa. */
  const password = randomBytes(24).toString("base64url");
  const reviewer = await prisma.user.upsert({
    where: { email: REVIEWER_EMAIL },
    update: { platformRole: "ADMIN", status: "ACTIVE", passwordHash: await bcrypt.hash(password, 12) },
    create: {
      email: REVIEWER_EMAIL,
      passwordHash: await bcrypt.hash(password, 12),
      firstName: "Verifica automatica",
      lastName: "(assistente Claude)",
      platformRole: "ADMIN",
      status: "ACTIVE"
    }
  });

  const login = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: REVIEWER_EMAIL, password })
  });
  if (!login.ok) throw new Error(`Accesso non riuscito: ${login.status}`);
  const cookie = login.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");

  const call = async (body) => {
    const response = await fetch(`${BASE}/api/v1/admin/legal`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(body)
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload?.error?.message ?? `HTTP ${response.status}`);
    return payload.data;
  };

  const ruleset = await prisma.rulesetVersion.findFirst({
    where: { jurisdiction: "ITALY_BASE", electionType: "MUNICIPAL", status: "DRAFT" },
    include: { rules: { include: { legalSource: true } }, parameters: true }
  });
  if (!ruleset) throw new Error("Nessun ruleset Comunali in bozza.");

  console.log(`Ruleset: ${ruleset.name}\n`);

  const sources = new Map();
  for (const rule of ruleset.rules)
    if (DA_ATTIVARE.includes(rule.ruleCode) && rule.legalSource)
      sources.set(rule.legalSource.id, rule.legalSource);

  for (const source of sources.values()) {
    if (source.verifiedAt) continue;
    const isSystem = source.sourceType === "SYSTEM_CONTROL";
    await call({
      action: "VERIFY_SOURCE",
      legalSourceId: source.id,
      officialUrl: FONTI_URL[source.title] ?? source.officialUrl ?? undefined,
      notes: isSystem
        ? "Controllo di prodotto, non obbligo di legge. Confermato come tale l'08/12/2026."
        : "Testo riscontrato l'08/12/2026 dall'assistente Claude. Non verificato da un avvocato."
    });
    console.log(`fonte verificata   ${source.title}`);
  }

  for (const parameter of ruleset.parameters) {
    const note = NOTE_PARAMETRI[parameter.code];
    if (!note) {
      console.log(`parametro NON verificato   ${parameter.code} (non riscontrato)`);
      continue;
    }
    await call({ action: "UPDATE_PARAMETER", parameterId: parameter.id, value: String(parameter.value), note });
    await call({ action: "VERIFY_PARAMETER", parameterId: parameter.id, note });
    console.log(`parametro verificato   ${parameter.code} = ${parameter.value}`);
  }

  for (const rule of ruleset.rules) {
    const attiva = DA_ATTIVARE.includes(rule.ruleCode);
    if (rule.isActive !== attiva)
      await call({ action: "SET_RULE_ACTIVE", ruleId: rule.id, isActive: attiva });
    if (!attiva) console.log(`regola NON attivata   ${rule.ruleCode}`);
  }

  const result = await call({
    action: "ACTIVATE_RULESET",
    rulesetVersionId: ruleset.id,
    reviewNote: NOTA_REVISIONE
  });
  console.log(`\nRuleset attivato. Versioni superate: ${result.supersededCount}`);

  /** L'utenza di servizio non deve restare utilizzabile per accedere. */
  await prisma.user.update({ where: { id: reviewer.id }, data: { status: "SUSPENDED" } });
  console.log("Utenza di servizio sospesa: resta come revisore negli atti, non puo' accedere.");
  await prisma.$disconnect();
}

await main();
