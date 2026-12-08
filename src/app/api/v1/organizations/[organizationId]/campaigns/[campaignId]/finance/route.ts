import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { requireSession } from "@/modules/auth/require-session";
import { EXPENSE_CATEGORY_CODES, findExpenseCategory } from "@/modules/finance/categories";
import { createDonor, listDonorAggregates, listDonors } from "@/modules/finance/donors";
import {
  createContribution,
  createExpense,
  createInKindContribution,
  createSupplier,
  getFinanceOverview,
  listContributions,
  listExpenses,
  listInKindContributions,
  listSuppliers,
  recordExpensePayment
} from "@/modules/finance/service";
import { getCampaignCalculations } from "@/modules/rules/service";

const money = z.string().regex(/^\d+(\.\d{1,2})?$/, "importo non valido");

const contributionSchema = z.object({
  kind: z.literal("CONTRIBUTION"),
  donorId: z.string().cuid().optional(),
  type: z.enum(["MONEY", "SELF_FINANCING", "THIRD_PARTY_PAYMENT", "OTHER"]),
  date: z.coerce.date(),
  amount: money,
  paymentMethod: z.string().max(100).optional(),
  notes: z.string().max(2000).optional()
});

const expenseSchema = z.object({
  kind: z.literal("EXPENSE"),
  supplierId: z.string().cuid().optional(),
  expenseDate: z.coerce.date(),
  description: z.string().min(1).max(1000),
  legalCategory: z.enum(EXPENSE_CATEGORY_CODES as [string, ...string[]]),
  grossAmount: money,
  vatAmount: money.optional(),
  /** Se non indicato lo deduce dalla categoria, ma resta un campo dell'utente. */
  relevantAmountForLimit: money.optional()
});

const inKindSchema = z.object({
  kind: z.literal("IN_KIND"),
  providerId: z.string().cuid().optional(),
  type: z.string().min(1).max(100),
  description: z.string().min(1).max(1000),
  serviceDate: z.coerce.date().optional(),
  estimatedValue: money,
  valuationMethod: z.string().min(3).max(500),
  valuationNotes: z.string().max(2000).optional(),
  paidByThirdParty: z.boolean().optional()
});

const donorSchema = z.object({
  kind: z.literal("DONOR"),
  type: z.enum(["INDIVIDUAL", "COMPANY", "ASSOCIATION", "POLITICAL_ENTITY", "OTHER"]),
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  companyName: z.string().max(200).optional(),
  taxCode: z.string().max(32).optional(),
  vatNumber: z.string().max(32).optional()
});

const supplierSchema = z.object({
  kind: z.literal("SUPPLIER"),
  name: z.string().min(1).max(200),
  vatNumber: z.string().max(32).optional()
});

const paymentSchema = z.object({
  kind: z.literal("PAYMENT"),
  expenseId: z.string().cuid(),
  amount: money
});

const bodySchema = z.discriminatedUnion("kind", [
  contributionSchema,
  expenseSchema,
  inKindSchema,
  donorSchema,
  supplierSchema,
  paymentSchema
]);

type RouteContext = { params: Promise<{ organizationId: string; campaignId: string }> };

export async function GET(_: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { organizationId, campaignId } = await context.params;
    const scope = { actorUserId: session.userId, organizationId, campaignId };

    const [overview, contributions, expenses, inKind, donors, suppliers, calculations] =
      await Promise.all([
        getFinanceOverview(scope),
        listContributions(scope),
        listExpenses(scope),
        listInKindContributions(scope),
        listDonorAggregates(session.userId, organizationId, campaignId),
        listSuppliers(session.userId, organizationId),
        getCampaignCalculations(session.userId, organizationId, campaignId)
      ]);

    return Response.json({
      data: { overview, contributions, expenses, inKind, donors, suppliers, calculations }
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { organizationId, campaignId } = await context.params;
    const scope = { actorUserId: session.userId, organizationId, campaignId };
    const input = bodySchema.parse(await request.json());

    switch (input.kind) {
      case "CONTRIBUTION":
        return Response.json({ data: await createContribution(scope, input) }, { status: 201 });

      case "EXPENSE": {
        /**
         * Se l'utente non indica quanto della spesa rileva per il limite, si
         * propone il lordo per le categorie che vi concorrono e zero per le
         * altre. Resta una proposta scritta su un campo suo, non una
         * determinazione del sistema.
         */
        const category = findExpenseCategory(input.legalCategory);
        const relevant =
          input.relevantAmountForLimit ?? (category?.relevantForLimit ? input.grossAmount : "0");
        return Response.json(
          { data: await createExpense(scope, { ...input, relevantAmountForLimit: relevant }) },
          { status: 201 }
        );
      }

      case "IN_KIND":
        return Response.json(
          { data: await createInKindContribution(scope, input) },
          { status: 201 }
        );

      case "DONOR":
        return Response.json(
          { data: await createDonor(session.userId, organizationId, campaignId, input) },
          { status: 201 }
        );

      case "SUPPLIER":
        return Response.json({ data: await createSupplier(scope, input) }, { status: 201 });

      case "PAYMENT":
        return Response.json({
          data: await recordExpensePayment(scope, input.expenseId, input.amount)
        });
    }
  } catch (error) {
    return errorResponse(error);
  }
}

/** Elenco dei finanziatori dell'organizzazione, per i menu a tendina. */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { organizationId } = await context.params;
    const { query } = z
      .object({ query: z.string().max(100).optional() })
      .parse(await request.json());
    return Response.json({ data: await listDonors(session.userId, organizationId, query) });
  } catch (error) {
    return errorResponse(error);
  }
}
