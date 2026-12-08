import Link from "next/link";

/**
 * Impianto pensato prima per il telefono.
 *
 * Su schermo stretto la navigazione e' una barra in alto, alta quanto serve, e
 * il contenuto comincia subito sotto: una colonna laterale scura a tutta altezza
 * su un telefono spinge il contenuto fuori dalla prima schermata, ed e' proprio
 * il contesto in cui questo prodotto verra' usato di piu', perche' una spesa si
 * registra mentre la si sostiene.
 *
 * Da `md` in su la stessa barra diventa la colonna laterale.
 *
 * Le voci di campagna non stanno qui: ogni schermata finanziaria appartiene a
 * una campagna precisa e senza quella non avrebbe senso. Le sezioni non ancora
 * costruite restano dichiarate come tali invece di fingersi collegamenti.
 */
const navigation = [{ label: "Le tue campagne", href: "/dashboard" }];

const upcoming = ["Conto corrente", "Documenti", "Rendiconto", "Assistente"];

export function DashboardShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-slate-50 md:grid md:min-h-screen md:grid-cols-[248px_1fr]">
      <header className="bg-slate-950 text-slate-100 md:hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <Link className="text-lg font-semibold tracking-tight" href="/dashboard">
            Conforme
          </Link>
          <nav aria-label="Navigazione principale">
            {navigation.map((item) => (
              <Link
                className="rounded-md px-3 py-2 text-sm underline"
                href={item.href}
                key={item.label}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <aside className="hidden bg-slate-950 px-5 py-6 text-slate-100 md:block">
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

      <main className="px-4 py-6 sm:px-6 md:p-10">{children}</main>
    </div>
  );
}
