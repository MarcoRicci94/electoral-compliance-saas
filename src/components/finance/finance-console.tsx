"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Overview = {
  contributions: string;
  expenses: { gross: string; paid: string; outstanding: string; relevantForLimit: string };
  inKindServices: string;
};

type Contribution = {
  id: string;
  date: string;
  amount: string;
  type: string;
  donorName: string | null;
  donorIsCompany: boolean;
  paymentMethod: string | null;
};

type Expense = {
  id: string;
  date: string;
  description: string;
  categoryLabel: string;
  grossAmount: string;
  relevantAmountForLimit: string;
  paidAmount: string;
  outstandingAmount: string;
  supplierName: string | null;
  hasInvoice: boolean;
};

type InKind = {
  id: string;
  date: string | null;
  type: string;
  description: string;
  estimatedValue: string;
  valuationMethod: string;
  providerName: string | null;
  hasSupportingDocument: boolean;
};

type DonorAggregate = {
  id: string;
  displayName: string;
  isCompany: boolean;
  yearTotal: string;
  campaignTotal: string;
  inKindTotal: string;
  contributionCount: number;
  year: number;
};

type Calculations = {
  values: Record<string, { label: string; value: string; unit?: string }>;
  unavailableReason?: string;
  notEvaluable: { ruleCode: string; message: string }[];
};

export type FinanceData = {
  overview: Overview;
  contributions: Contribution[];
  expenses: Expense[];
  inKind: InKind[];
  donors: DonorAggregate[];
  suppliers: { id: string; name: string }[];
  calculations: Calculations;
};

type Category = { code: string; label: string; relevantForLimit: boolean };

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const money = (value: string) => euro.format(Number(value));
const showDate = (value: string | null) =>
  value ? new Date(`${value}T00:00:00Z`).toLocaleDateString("it-IT") : "—";

const contributionTypes: Record<string, string> = {
  MONEY: "Denaro",
  SELF_FINANCING: "Autofinanziamento",
  THIRD_PARTY_PAYMENT: "Pagato da terzi",
  OTHER: "Altro"
};

type Tab = "CONTRIBUTI" | "SPESE" | "SERVIZI" | "FINANZIATORI";

export function FinanceConsole({
  organizationId,
  campaignId,
  categories,
  initial,
  canWrite,
  writeBlockedReason
}: {
  organizationId: string;
  campaignId: string;
  categories: Category[];
  initial: FinanceData;
  canWrite: boolean;
  writeBlockedReason?: string;
}) {
  const router = useRouter();
  const endpoint = `/api/v1/organizations/${organizationId}/campaigns/${campaignId}/finance`;
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState<Tab>("CONTRIBUTI");
  const [form, setForm] = useState<Tab | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [donorOptions, setDonorOptions] = useState<{ id: string; displayName: string }[]>([]);

  const reload = useCallback(async () => {
    const response = await fetch(endpoint);
    if (response.ok) setData((await response.json()).data as FinanceData);
    router.refresh();
  }, [endpoint, router]);

  const loadDonors = useCallback(async () => {
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    });
    if (response.ok) setDonorOptions((await response.json()).data);
  }, [endpoint]);

  useEffect(() => {
    if (form === "CONTRIBUTI" || form === "SERVIZI") void loadDonors();
  }, [form, loadDonors]);

  async function send(body: unknown): Promise<boolean> {
    setError("");
    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Registrazione non riuscita");
        return false;
      }
      await reload();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>, build: (f: FormData) => unknown) {
    event.preventDefault();
    const element = event.currentTarget;
    if (await send(build(new FormData(element)))) {
      element.reset();
      setForm(null);
    }
  }

  const limit = data.calculations.values.SPENDING_LIMIT;
  const spent = Number(data.overview.expenses.relevantForLimit);
  const margin = limit ? Number(limit.value) - spent : null;
  const usedShare = limit && Number(limit.value) > 0 ? spent / Number(limit.value) : null;

  return (
    <div className="space-y-6">
      {!canWrite && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {writeBlockedReason ??
            "L'abbonamento non consente di registrare nuovi dati. I dati esistenti restano leggibili."}
        </p>
      )}
      {error && (
        <p
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Entrate registrate", data.overview.contributions],
          ["Spese sostenute", data.overview.expenses.gross],
          ["Ancora da pagare", data.overview.expenses.outstanding],
          ["Beni e servizi ricevuti", data.overview.inKindServices]
        ].map(([label, value]) => (
          <article className="rounded-xl border bg-white p-5" key={label}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{money(value)}</p>
          </article>
        ))}
      </section>

      <section className="rounded-xl border bg-white p-6">
        <h2 className="text-lg font-semibold">Limite di spesa</h2>
        {limit ? (
          <>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2">
              <p>
                <span className="text-sm text-slate-500">Rilevante per il limite</span>
                <span className="ml-3 text-2xl font-semibold">
                  {money(data.overview.expenses.relevantForLimit)}
                </span>
              </p>
              <p>
                <span className="text-sm text-slate-500">Limite applicabile</span>
                <span className="ml-3 text-2xl font-semibold">{money(limit.value)}</span>
              </p>
              <p>
                <span className="text-sm text-slate-500">Margine</span>
                <span
                  className={`ml-3 text-2xl font-semibold ${
                    margin !== null && margin < 0 ? "text-red-700" : "text-emerald-700"
                  }`}
                >
                  {margin !== null ? money(String(margin)) : "—"}
                </span>
              </p>
            </div>
            {usedShare !== null && (
              <div className="mt-4">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full ${usedShare > 1 ? "bg-red-600" : usedShare > 0.9 ? "bg-amber-500" : "bg-emerald-600"}`}
                    style={{ width: `${Math.min(usedShare * 100, 100)}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Utilizzato il{" "}
                  {(usedShare * 100).toLocaleString("it-IT", {
                    maximumFractionDigits: 1
                  })}
                  % del limite.
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="mt-3 rounded-lg border border-slate-300 bg-slate-50 p-4 text-sm text-slate-700">
            <p>{data.calculations.unavailableReason ?? "Limite non disponibile."}</p>
            {data.calculations.notEvaluable.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5">
                {data.calculations.notEvaluable.map((item) => (
                  <li key={item.ruleCode}>
                    <span className="font-mono text-xs">{item.ruleCode}</span>: {item.message}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-slate-600">
              Le spese continuano a essere registrate e sommate: quando il limite diventa
              calcolabile, il margine compare senza bisogno di reinserire nulla.
            </p>
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-white">
        <nav className="flex flex-wrap gap-1 border-b p-2" aria-label="Sezioni finanziarie">
          {(
            [
              ["CONTRIBUTI", `Contributi (${data.contributions.length})`],
              ["SPESE", `Spese (${data.expenses.length})`],
              ["SERVIZI", `Servizi ricevuti (${data.inKind.length})`],
              ["FINANZIATORI", `Finanziatori (${data.donors.length})`]
            ] as const
          ).map(([value, label]) => (
            <button
              className={`rounded px-4 py-2 text-sm ${
                tab === value ? "bg-slate-900 font-medium text-white" : "hover:bg-slate-100"
              }`}
              key={value}
              onClick={() => {
                setTab(value);
                setForm(null);
              }}
              type="button"
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="p-6">
          {tab !== "FINANZIATORI" && canWrite && (
            <button
              className="mb-5 rounded border px-4 py-2 text-sm font-medium"
              onClick={() => setForm(form === tab ? null : tab)}
              type="button"
            >
              {form === tab
                ? "Annulla"
                : `+ Registra ${tab === "CONTRIBUTI" ? "un contributo" : tab === "SPESE" ? "una spesa" : "un bene o servizio ricevuto"}`}
            </button>
          )}

          {form === "CONTRIBUTI" && (
            <form
              className="mb-6 grid gap-4 rounded-lg border bg-slate-50 p-5 sm:grid-cols-2"
              onSubmit={(event) =>
                submit(event, (f) => ({
                  kind: "CONTRIBUTION",
                  type: f.get("type"),
                  date: f.get("date"),
                  amount: String(f.get("amount")).replace(",", "."),
                  donorId: String(f.get("donorId") || "") || undefined,
                  paymentMethod: String(f.get("paymentMethod") || "") || undefined
                }))
              }
            >
              <label className="text-sm font-medium">
                Data
                <input
                  className="mt-1 w-full rounded border p-2"
                  name="date"
                  required
                  type="date"
                />
              </label>
              <label className="text-sm font-medium">
                Importo
                <input
                  className="mt-1 w-full rounded border p-2"
                  inputMode="decimal"
                  name="amount"
                  placeholder="500.00"
                  required
                />
              </label>
              <label className="text-sm font-medium">
                Tipo
                <select className="mt-1 w-full rounded border bg-white p-2" name="type">
                  <option value="MONEY">Contributo in denaro</option>
                  <option value="SELF_FINANCING">Autofinanziamento</option>
                  <option value="THIRD_PARTY_PAYMENT">Spesa pagata da terzi</option>
                  <option value="OTHER">Altro</option>
                </select>
              </label>
              <label className="text-sm font-medium">
                Da chi
                <select className="mt-1 w-full rounded border bg-white p-2" name="donorId">
                  <option value="">— nessuno / me stesso —</option>
                  {donorOptions.map((donor) => (
                    <option key={donor.id} value={donor.id}>
                      {donor.displayName}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  I finanziatori si aggiungono dalla scheda Finanziatori.
                </span>
              </label>
              <label className="text-sm font-medium">
                Modalita&apos; di pagamento
                <input
                  className="mt-1 w-full rounded border p-2"
                  name="paymentMethod"
                  placeholder="Bonifico"
                />
              </label>
              <div className="sm:col-span-2">
                <button
                  className="rounded bg-blue-800 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
                  disabled={busy}
                  type="submit"
                >
                  Registra il contributo
                </button>
              </div>
            </form>
          )}

          {form === "SPESE" && (
            <form
              className="mb-6 grid gap-4 rounded-lg border bg-slate-50 p-5 sm:grid-cols-2"
              onSubmit={(event) =>
                submit(event, (f) => ({
                  kind: "EXPENSE",
                  expenseDate: f.get("expenseDate"),
                  description: f.get("description"),
                  legalCategory: f.get("legalCategory"),
                  grossAmount: String(f.get("grossAmount")).replace(",", "."),
                  supplierId: String(f.get("supplierId") || "") || undefined
                }))
              }
            >
              <label className="text-sm font-medium">
                Data
                <input
                  className="mt-1 w-full rounded border p-2"
                  name="expenseDate"
                  required
                  type="date"
                />
              </label>
              <label className="text-sm font-medium">
                Importo lordo
                <input
                  className="mt-1 w-full rounded border p-2"
                  inputMode="decimal"
                  name="grossAmount"
                  placeholder="1220.00"
                  required
                />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Descrizione
                <input
                  className="mt-1 w-full rounded border p-2"
                  name="description"
                  placeholder="Stampa 5.000 volantini"
                  required
                />
              </label>
              <label className="text-sm font-medium">
                Categoria
                <select className="mt-1 w-full rounded border bg-white p-2" name="legalCategory">
                  {categories.map((category) => (
                    <option key={category.code} value={category.code}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Fornitore
                <select className="mt-1 w-full rounded border bg-white p-2" name="supplierId">
                  <option value="">— non indicato —</option>
                  {data.suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sm:col-span-2">
                <button
                  className="rounded bg-blue-800 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
                  disabled={busy}
                  type="submit"
                >
                  Registra la spesa
                </button>
              </div>
            </form>
          )}

          {form === "SERVIZI" && (
            <form
              className="mb-6 grid gap-4 rounded-lg border bg-slate-50 p-5 sm:grid-cols-2"
              onSubmit={(event) =>
                submit(event, (f) => ({
                  kind: "IN_KIND",
                  type: f.get("type"),
                  description: f.get("description"),
                  serviceDate: String(f.get("serviceDate") || "") || undefined,
                  estimatedValue: String(f.get("estimatedValue")).replace(",", "."),
                  valuationMethod: f.get("valuationMethod"),
                  providerId: String(f.get("providerId") || "") || undefined
                }))
              }
            >
              <label className="text-sm font-medium">
                Che cosa hai ricevuto
                <input
                  className="mt-1 w-full rounded border p-2"
                  name="type"
                  placeholder="Servizio fotografico"
                  required
                />
              </label>
              <label className="text-sm font-medium">
                Data
                <input className="mt-1 w-full rounded border p-2" name="serviceDate" type="date" />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Descrizione
                <input
                  className="mt-1 w-full rounded border p-2"
                  name="description"
                  placeholder="Otto ore di servizio fotografico per il comizio del 12 settembre"
                  required
                />
              </label>
              <label className="text-sm font-medium">
                Da chi
                <select className="mt-1 w-full rounded border bg-white p-2" name="providerId">
                  <option value="">— non indicato —</option>
                  {donorOptions.map((donor) => (
                    <option key={donor.id} value={donor.id}>
                      {donor.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Valore stimato
                <input
                  className="mt-1 w-full rounded border p-2"
                  inputMode="decimal"
                  name="estimatedValue"
                  placeholder="800.00"
                  required
                />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Come hai calcolato il valore
                <input
                  className="mt-1 w-full rounded border p-2"
                  name="valuationMethod"
                  placeholder="Preventivo di un fotografo per prestazione equivalente"
                  required
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  Un valore senza criterio non e&apos; difendibile davanti a chi lo controlla.
                </span>
              </label>
              <div className="sm:col-span-2">
                <button
                  className="rounded bg-blue-800 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
                  disabled={busy}
                  type="submit"
                >
                  Registra il bene o servizio
                </button>
              </div>
            </form>
          )}

          {tab === "CONTRIBUTI" && (
            <Listing
              empty="Nessun contributo registrato."
              head={["Data", "Da chi", "Tipo", "Modalita'", "Importo"]}
              rows={data.contributions.map((row) => [
                showDate(row.date),
                row.donorName ?? <span className="text-slate-400">—</span>,
                contributionTypes[row.type] ?? row.type,
                row.paymentMethod ?? "—",
                <span className="font-medium" key="a">
                  {money(row.amount)}
                </span>
              ])}
            />
          )}

          {tab === "SPESE" && (
            <Listing
              empty="Nessuna spesa registrata."
              head={["Data", "Descrizione", "Categoria", "Fornitore", "Lordo", "Da pagare"]}
              rows={data.expenses.map((row) => [
                showDate(row.date),
                row.description,
                row.categoryLabel,
                row.supplierName ?? "—",
                <span className="font-medium" key="g">
                  {money(row.grossAmount)}
                </span>,
                Number(row.outstandingAmount) > 0 ? (
                  <span className="text-amber-800" key="o">
                    {money(row.outstandingAmount)}
                  </span>
                ) : (
                  <span className="text-emerald-700" key="o">
                    pagata
                  </span>
                )
              ])}
            />
          )}

          {tab === "SERVIZI" && (
            <Listing
              empty="Nessun bene o servizio ricevuto registrato."
              head={["Data", "Che cosa", "Da chi", "Criterio di stima", "Valore"]}
              rows={data.inKind.map((row) => [
                showDate(row.date),
                row.type,
                row.providerName ?? "—",
                <span className="text-slate-600" key="m">
                  {row.valuationMethod}
                </span>,
                <span className="font-medium" key="v">
                  {money(row.estimatedValue)}
                </span>
              ])}
            />
          )}

          {tab === "FINANZIATORI" && (
            <>
              {canWrite && (
                <form
                  className="mb-6 grid gap-4 rounded-lg border bg-slate-50 p-5 sm:grid-cols-2"
                  onSubmit={(event) =>
                    submit(event, (f) => ({
                      kind: "DONOR",
                      type: f.get("type"),
                      firstName: String(f.get("firstName") || "") || undefined,
                      lastName: String(f.get("lastName") || "") || undefined,
                      companyName: String(f.get("companyName") || "") || undefined,
                      taxCode: String(f.get("taxCode") || "") || undefined
                    }))
                  }
                >
                  <label className="text-sm font-medium">
                    Tipo
                    <select className="mt-1 w-full rounded border bg-white p-2" name="type">
                      <option value="INDIVIDUAL">Persona fisica</option>
                      <option value="COMPANY">Societa&apos;</option>
                      <option value="ASSOCIATION">Associazione</option>
                      <option value="POLITICAL_ENTITY">Partito o lista</option>
                      <option value="OTHER">Altro</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Codice fiscale o partita IVA
                    <input className="mt-1 w-full rounded border p-2" name="taxCode" />
                  </label>
                  <label className="text-sm font-medium">
                    Nome <span className="font-normal text-slate-500">(persona fisica)</span>
                    <input className="mt-1 w-full rounded border p-2" name="firstName" />
                  </label>
                  <label className="text-sm font-medium">
                    Cognome <span className="font-normal text-slate-500">(persona fisica)</span>
                    <input className="mt-1 w-full rounded border p-2" name="lastName" />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    Denominazione{" "}
                    <span className="font-normal text-slate-500">(societa&apos; o ente)</span>
                    <input className="mt-1 w-full rounded border p-2" name="companyName" />
                  </label>
                  <div className="sm:col-span-2">
                    <button
                      className="rounded bg-blue-800 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
                      disabled={busy}
                      type="submit"
                    >
                      Aggiungi il finanziatore
                    </button>
                  </div>
                </form>
              )}
              <p className="mb-4 text-sm text-slate-600">
                Il totale annuo somma quanto ciascun soggetto ha erogato nell&apos;anno solare,
                escluso il tuo autofinanziamento: gli obblighi dichiarativi sono parametrati al
                complessivo per soggetto, non alla singola erogazione.
              </p>
              <Listing
                empty="Nessun finanziatore con erogazioni registrate."
                head={[
                  "Finanziatore",
                  "Erogazioni",
                  "Totale campagna",
                  "Beni e servizi",
                  "Totale anno"
                ]}
                rows={data.donors.map((row) => [
                  <span key="n">
                    {row.displayName}
                    {row.isCompany && (
                      <span className="ml-2 rounded bg-slate-200 px-2 py-0.5 text-xs">
                        societa&apos;
                      </span>
                    )}
                  </span>,
                  row.contributionCount,
                  money(row.campaignTotal),
                  money(row.inKindTotal),
                  <span className="font-medium" key="y">
                    {money(row.yearTotal)}{" "}
                    <span className="text-xs font-normal text-slate-500">({row.year})</span>
                  </span>
                ])}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function Listing({
  head,
  rows,
  empty
}: {
  head: string[];
  rows: React.ReactNode[][];
  empty: string;
}) {
  if (rows.length === 0) return <p className="py-6 text-sm text-slate-500">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b text-slate-600">
          <tr>
            {head.map((label) => (
              <th className="py-2 pr-4 font-medium" key={label}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((cells, index) => (
            <tr key={index}>
              {cells.map((cell, cellIndex) => (
                <td className="py-3 pr-4 align-top" key={cellIndex}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
