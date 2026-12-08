import { redirect } from "next/navigation";
import { getSession } from "@/modules/auth/session";

/**
 * Non c'e' una pagina pubblica di presentazione: verra' progettata a parte.
 * Nel frattempo la radice porta dove serve, senza una vetrina provvisoria che
 * finirebbe per sembrare definitiva.
 *
 * L'API di registrazione resta attiva: gli account si creano con
 * `npm run account:create`, finche' non esiste la schermata.
 */
export default async function Home() {
  redirect((await getSession()) ? "/dashboard" : "/login");
}
