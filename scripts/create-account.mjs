/**
 * Crea un account dalla riga di comando.
 *
 * Sostituisce la schermata di registrazione finche' non viene progettata. La
 * password si digita a video e non viene passata come argomento: finirebbe
 * nella cronologia della shell e nell'elenco dei processi.
 *
 *   npm run account:create -- email@esempio.it Nome Cognome
 */
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const [email, firstName, lastName] = process.argv.slice(2);
if (!email || !firstName || !lastName) {
  console.error("Uso: npm run account:create -- <email> <nome> <cognome>");
  process.exit(1);
}

const prisma = new PrismaClient();
const normalized = email.trim().toLowerCase();

if (await prisma.user.findUnique({ where: { email: normalized }, select: { id: true } })) {
  console.error(`Esiste gia' un account con l'indirizzo ${normalized}.`);
  process.exit(1);
}

const rl = createInterface({ input: stdin, output: stdout });
const password = await rl.question("Password (almeno 12 caratteri): ");
rl.close();

if (password.length < 12) {
  console.error("La password deve avere almeno 12 caratteri.");
  process.exit(1);
}

const user = await prisma.user.create({
  data: {
    email: normalized,
    passwordHash: await bcrypt.hash(password, 12),
    firstName: firstName.trim(),
    lastName: lastName.trim()
  },
  select: { id: true, email: true }
});

console.log(`\nAccount creato: ${user.email}`);
console.log("L'organizzazione e la prova gratuita nascono alla prima campagna.");
await prisma.$disconnect();
