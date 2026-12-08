import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", include: ["src/**/*.unit.test.ts"] }
      },
      {
        resolve: { alias },
        test: { name: "rules", include: ["src/**/*.rules.test.ts"] }
      },
      {
        resolve: { alias },
        /**
         * Richiedono un PostgreSQL migrato: non fanno parte del gate predefinito.
         * Il limite di tempo e' alto perche' parlano con un database remoto e
         * perche' ogni scrittura finanziaria fa ripartire la valutazione delle
         * regole: e' il costo reale dell'operazione, non lentezza del test.
         */
        test: {
          name: "integration",
          include: ["src/**/*.integration.test.ts"],
          testTimeout: 30_000,
          hookTimeout: 30_000
        }
      }
    ]
  }
});
