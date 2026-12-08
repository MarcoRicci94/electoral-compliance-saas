import {
  ContributionStatus,
  ContributionType,
  ExpenseStatus,
  InKindContributionStatus,
  type Prisma
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { requireCampaignPermission, requireOrganizationMember } from "@/modules/access/service";
import { findExpenseCategory } from "@/modules/finance/categories";
import { donorDisplayName } from "@/modules/finance/donors";
import { requireWriteEntitlement } from "@/modules/billing/service";
import { refreshMandataryRequirement } from "@/modules/campaigns/setup";

type FinanceScope = { actorUserId: string; organizationId: string; campaignId: string };

export async function createContribution(
  scope: FinanceScope,
  input: {
    donorId?: string;
    type: ContributionType;
    date: Date;
    amount: string;
    paymentMethod?: string;
    notes?: string;
  }
) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:write"
  );
  await requireWriteEntitlement(scope.organizationId);
  const contribution = await prisma.$transaction(async (tx) => {
    const created = await tx.contribution.create({
      data: {
        campaignId: scope.campaignId,
        donorId: input.donorId,
        type: input.type,
        date: input.date,
        amount: input.amount,
        paymentMethod: input.paymentMethod,
        notes: input.notes,
        status: ContributionStatus.CONFIRMED
      }
    });
    await tx.auditLog.create({
      data: {
        organizationId: scope.organizationId,
        campaignId: scope.campaignId,
        userId: scope.actorUserId,
        action: "CONTRIBUTION_CREATED",
        entityType: "Contribution",
        entityId: created.id,
        afterJson: {
          amount: created.amount.toString(),
          type: created.type
        } as Prisma.InputJsonValue
      }
    });
    return created;
  });

  return { contribution, ...(await reevaluateAfterFinanceChange(scope)) };
}

/**
 * Un contributo registrato puo' smentire il regime dichiarato all'apertura: chi
 * aveva dichiarato una campagna interamente autofinanziata e incassa un apporto
 * di terzi cambia presupposti. La rivalutazione parte subito.
 *
 * Se fallisce, il contributo resta comunque registrato: il fatto finanziario e'
 * autorevole e non va perso perche' il motore delle regole non ha risposto. Il
 * chiamante riceve l'esito e sa che il regime e' da rivalutare.
 */
async function reevaluateAfterFinanceChange(scope: FinanceScope) {
  try {
    const mandatary = await refreshMandataryRequirement(
      scope.actorUserId,
      scope.organizationId,
      scope.campaignId
    );
    return { reevaluated: true as const, mandatary };
  } catch (error) {
    console.error("Rivalutazione non riuscita dopo una modifica finanziaria", error);
    return { reevaluated: false as const, mandatary: null };
  }
}

export async function createExpense(
  scope: FinanceScope,
  input: {
    supplierId?: string;
    expenseDate: Date;
    description: string;
    legalCategory: string;
    subcategory?: string;
    grossAmount: string;
    netAmount?: string;
    vatAmount?: string;
    relevantAmountForLimit: string;
  }
) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:write"
  );
  await requireWriteEntitlement(scope.organizationId);
  return prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        campaignId: scope.campaignId,
        supplierId: input.supplierId,
        expenseDate: input.expenseDate,
        description: input.description,
        legalCategory: input.legalCategory,
        subcategory: input.subcategory,
        grossAmount: input.grossAmount,
        netAmount: input.netAmount,
        vatAmount: input.vatAmount,
        relevantAmountForLimit: input.relevantAmountForLimit,
        paidAmount: "0",
        outstandingAmount: input.grossAmount,
        status: ExpenseStatus.RECORDED
      }
    });
    await tx.auditLog.create({
      data: {
        organizationId: scope.organizationId,
        campaignId: scope.campaignId,
        userId: scope.actorUserId,
        action: "EXPENSE_CREATED",
        entityType: "Expense",
        entityId: expense.id,
        afterJson: {
          grossAmount: expense.grossAmount.toString(),
          relevantAmountForLimit: expense.relevantAmountForLimit.toString()
        } as Prisma.InputJsonValue
      }
    });
    return expense;
  });
}

export async function getFinanceOverview(
  scope: Omit<FinanceScope, "actorUserId"> & { actorUserId: string }
) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:read"
  );
  const [contributions, expenses, services] = await Promise.all([
    prisma.contribution.aggregate({
      where: {
        campaignId: scope.campaignId,
        status: ContributionStatus.CONFIRMED,
        deletedAt: null
      },
      _sum: { amount: true }
    }),
    prisma.expense.aggregate({
      where: { campaignId: scope.campaignId, deletedAt: null, status: { not: ExpenseStatus.VOID } },
      _sum: {
        grossAmount: true,
        paidAmount: true,
        outstandingAmount: true,
        relevantAmountForLimit: true
      }
    }),
    prisma.inKindContribution.aggregate({
      where: { campaignId: scope.campaignId, status: "CONFIRMED" },
      _sum: { estimatedValue: true }
    })
  ]);
  return {
    contributions: contributions._sum.amount?.toString() ?? "0",
    expenses: {
      gross: expenses._sum.grossAmount?.toString() ?? "0",
      paid: expenses._sum.paidAmount?.toString() ?? "0",
      outstanding: expenses._sum.outstandingAmount?.toString() ?? "0",
      relevantForLimit: expenses._sum.relevantAmountForLimit?.toString() ?? "0"
    },
    inKindServices: services._sum.estimatedValue?.toString() ?? "0"
  };
}

/* ------------------------------------------------------------------ *
 * Fornitori, servizi ricevuti, pagamenti ed elenchi.
 * ------------------------------------------------------------------ */

export async function createSupplier(
  scope: FinanceScope,
  input: { name: string; taxCode?: string; vatNumber?: string; address?: string }
) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:write"
  );
  await requireWriteEntitlement(scope.organizationId);
  return prisma.supplier.create({
    data: {
      organizationId: scope.organizationId,
      name: input.name.trim(),
      taxCode: input.taxCode?.trim().toUpperCase() || null,
      vatNumber: input.vatNumber?.trim() || null,
      address: input.address?.trim() || null
    },
    select: { id: true, name: true, vatNumber: true }
  });
}

export async function listSuppliers(actorUserId: string, organizationId: string) {
  await requireOrganizationMember(actorUserId, organizationId);
  return prisma.supplier.findMany({
    where: { organizationId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, vatNumber: true },
    take: 200
  });
}

/**
 * Beni e servizi ricevuti senza pagarli.
 *
 * Il valore e' una stima, e come tale va dichiarato: il metodo con cui e' stato
 * calcolato viene chiesto insieme all'importo, perche' un valore senza criterio
 * non e' difendibile davanti a chi lo controlla.
 */
export async function createInKindContribution(
  scope: FinanceScope,
  input: {
    providerId?: string;
    type: string;
    description: string;
    serviceDate?: Date;
    estimatedValue: string;
    valuationMethod: string;
    valuationNotes?: string;
    paidByThirdParty?: boolean;
  }
) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:write"
  );
  await requireWriteEntitlement(scope.organizationId);

  const created = await prisma.$transaction(async (tx) => {
    const contribution = await tx.inKindContribution.create({
      data: {
        campaignId: scope.campaignId,
        providerId: input.providerId,
        type: input.type,
        description: input.description.trim(),
        serviceDate: input.serviceDate,
        estimatedValue: input.estimatedValue,
        valuationMethod: input.valuationMethod.trim(),
        valuationNotes: input.valuationNotes?.trim() || null,
        paidByThirdParty: input.paidByThirdParty ?? false,
        status: InKindContributionStatus.CONFIRMED
      }
    });
    await tx.auditLog.create({
      data: {
        organizationId: scope.organizationId,
        campaignId: scope.campaignId,
        userId: scope.actorUserId,
        action: "IN_KIND_CONTRIBUTION_CREATED",
        entityType: "InKindContribution",
        entityId: contribution.id,
        afterJson: {
          estimatedValue: contribution.estimatedValue.toString(),
          valuationMethod: contribution.valuationMethod
        } as Prisma.InputJsonValue
      }
    });
    return contribution;
  });

  /** Un bene ricevuto da altri puo' cambiare il regime tanto quanto un bonifico. */
  return { inKindContribution: created, ...(await reevaluateAfterFinanceChange(scope)) };
}

/**
 * Registra un pagamento su una spesa gia' annotata.
 *
 * Spesa e pagamento restano due fatti distinti: la spesa e' sostenuta quando
 * l'obbligazione sorge, il pagamento quando il denaro esce. Confonderli
 * significherebbe non vedere cio' che resta da pagare a fine campagna.
 */
export async function recordExpensePayment(scope: FinanceScope, expenseId: string, amount: string) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:write"
  );
  await requireWriteEntitlement(scope.organizationId);

  return prisma.$transaction(async (tx) => {
    const expense = await tx.expense.findFirst({
      where: { id: expenseId, campaignId: scope.campaignId, deletedAt: null },
      select: { id: true, grossAmount: true, paidAmount: true, status: true }
    });
    if (!expense) throw new HttpError(404, "EXPENSE_NOT_FOUND", "Spesa non trovata");

    const paid = expense.paidAmount.plus(amount);
    if (paid.greaterThan(expense.grossAmount))
      throw new HttpError(
        422,
        "PAYMENT_EXCEEDS_EXPENSE",
        `Il pagamento supera l'importo della spesa: restano da pagare ${expense.grossAmount.minus(expense.paidAmount).toFixed(2)} euro.`
      );

    const outstanding = expense.grossAmount.minus(paid);
    const updated = await tx.expense.update({
      where: { id: expense.id },
      data: {
        paidAmount: paid,
        outstandingAmount: outstanding,
        status: outstanding.isZero() ? ExpenseStatus.PAID : ExpenseStatus.PARTIALLY_PAID
      }
    });
    await tx.auditLog.create({
      data: {
        organizationId: scope.organizationId,
        campaignId: scope.campaignId,
        userId: scope.actorUserId,
        action: "EXPENSE_PAYMENT_RECORDED",
        entityType: "Expense",
        entityId: expense.id,
        beforeJson: { paidAmount: expense.paidAmount.toString() } as Prisma.InputJsonValue,
        afterJson: {
          paidAmount: updated.paidAmount.toString(),
          outstandingAmount: updated.outstandingAmount.toString(),
          status: updated.status
        } as Prisma.InputJsonValue
      }
    });
    return updated;
  });
}

export async function listContributions(scope: FinanceScope) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:read"
  );
  const rows = await prisma.contribution.findMany({
    where: { campaignId: scope.campaignId, deletedAt: null },
    include: {
      donor: {
        select: { id: true, type: true, firstName: true, lastName: true, companyName: true }
      }
    },
    orderBy: { date: "desc" },
    take: 200
  });
  return rows.map((row) => ({
    id: row.id,
    date: row.date.toISOString().slice(0, 10),
    amount: row.amount.toFixed(2),
    type: row.type,
    status: row.status,
    paymentMethod: row.paymentMethod,
    notes: row.notes,
    donorName: row.donor ? donorDisplayName(row.donor) : null,
    donorIsCompany: row.donor?.type === "COMPANY"
  }));
}

export async function listExpenses(scope: FinanceScope) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:read"
  );
  const rows = await prisma.expense.findMany({
    where: { campaignId: scope.campaignId, deletedAt: null },
    include: { supplier: { select: { name: true } } },
    orderBy: { expenseDate: "desc" },
    take: 200
  });
  return rows.map((row) => ({
    id: row.id,
    date: row.expenseDate.toISOString().slice(0, 10),
    description: row.description,
    category: row.legalCategory,
    categoryLabel: findExpenseCategory(row.legalCategory)?.label ?? row.legalCategory,
    grossAmount: row.grossAmount.toFixed(2),
    relevantAmountForLimit: row.relevantAmountForLimit.toFixed(2),
    paidAmount: row.paidAmount.toFixed(2),
    outstandingAmount: row.outstandingAmount.toFixed(2),
    status: row.status,
    supplierName: row.supplier?.name ?? null,
    hasInvoice: row.invoiceDocumentId !== null
  }));
}

export async function listInKindContributions(scope: FinanceScope) {
  await requireCampaignPermission(
    scope.actorUserId,
    scope.organizationId,
    scope.campaignId,
    "finance:read"
  );
  const rows = await prisma.inKindContribution.findMany({
    where: { campaignId: scope.campaignId },
    include: {
      provider: {
        select: { id: true, type: true, firstName: true, lastName: true, companyName: true }
      }
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });
  return rows.map((row) => ({
    id: row.id,
    date: row.serviceDate?.toISOString().slice(0, 10) ?? null,
    type: row.type,
    description: row.description,
    estimatedValue: row.estimatedValue.toFixed(2),
    valuationMethod: row.valuationMethod,
    paidByThirdParty: row.paidByThirdParty,
    providerName: row.provider ? donorDisplayName(row.provider) : null,
    hasSupportingDocument: row.supportingDocumentId !== null
  }));
}
