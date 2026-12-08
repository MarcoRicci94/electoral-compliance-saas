import Link from "next/link";

/**
 * Le voci si raggiungono dalla campagna, non dalla barra laterale: ogni schermata
 * finanziaria appartiene a una campagna precisa e senza quella non ha senso.
 * Le sezioni non ancora costruite restano dichiarate come tali invece di
 * presentarsi come collegamenti che non portano da nessuna parte.
 */
const navigation = [{ label: "Le tue campagne", href: "/dashboard" }];

const upcoming = ["Conto corrente", "Documenti", "Rendiconto", "Assistente"];

export function DashboardShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-slate-50 md:grid md:grid-cols-[248px_1fr]">
      <aside className="bg-slate-950 px-5 py-6 text-slate-100">
        <Link className="mb-9 block text-xl font-semibold tracking-tight" href="/dashboard">
          Conforme
        </Link>
        <nav aria-label="Navigazione principale" className="space-y-1">
          {navigation.map((item) => (
            <Link
              className="block rounded-md px-3 py-2 text-sm hover:bg-slate-800"
              href={item.href}
              key={item.label}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-8 border-t border-slate-700 pt-5">
          <p className="px-3 text-xs tracking-wide text-slate-500 uppercase">In arrivo</p>
          <ul className="mt-2 space-y-1 text-sm text-slate-500">
            {upcoming.map((item) => (
              <li className="px-3 py-1" key={item}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="p-5 md:p-10">{children}</main>
    </div>
  );
}
