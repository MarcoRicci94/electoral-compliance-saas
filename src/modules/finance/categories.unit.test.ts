import { describe, expect, it } from "vitest";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_CODES,
  findExpenseCategory,
  isExpenseCategory
} from "@/modules/finance/categories";

describe("tassonomia delle spese", () => {
  it("i codici sono univoci", () => {
    expect(new Set(EXPENSE_CATEGORY_CODES).size).toBe(EXPENSE_CATEGORY_CODES.length);
  });

  it("ogni categoria ha etichetta e descrizione non vuote", () => {
    for (const category of EXPENSE_CATEGORIES) {
      expect(category.label.trim().length, category.code).toBeGreaterThan(0);
      expect(category.description.trim().length, category.code).toBeGreaterThan(0);
    }
  });

  it("riconosce un codice noto e rifiuta uno sconosciuto", () => {
    expect(isExpenseCategory("PROPAGANDA_STAMPA")).toBe(true);
    expect(isExpenseCategory("INVENTATA")).toBe(false);
    expect(findExpenseCategory("INVENTATA")).toBeUndefined();
  });

  /**
   * Il valore proposto e' solo un punto di partenza scritto su un campo
   * dell'utente: serve che la distinzione esista, non che sia definitiva.
   */
  it("distingue le categorie che concorrono al limite da quelle che non vi concorrono", () => {
    expect(findExpenseCategory("PROPAGANDA_STAMPA")?.relevantForLimit).toBe(true);
    expect(findExpenseCategory("ONERI_FINANZIARI")?.relevantForLimit).toBe(false);
  });

  it("prevede sempre una via d'uscita per le spese che non rientrano altrove", () => {
    expect(findExpenseCategory("ALTRO")).toBeDefined();
  });
});
