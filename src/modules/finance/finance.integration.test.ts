import { randomUUID } from "node:crypto";
import { CampaignRole, MembershipStatus, OrganizationType } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { createDonor, listDonorAggregates, listDonors } from "@/modules/finance/donors";
import {
  createContribution,
  createExpense,
  createInKindContribution,
  createSupplier,
  getFinanceOverview,
  listExpenses,
  recordExpensePayment
} from "@/modules/finance/service";

/**
 * Registrazione finanziaria su database reale: due organizzazioni distinte, per
 * verificare che l'anagrafica dei finanziatori non attraversi il confine fra
 * l'una e l'altra.
 */
const suffix = randomUUID().slice(0, 8);

type Tenant = { userId: string; organizationId: string; campaignId: string; planId: string };
const alfa = {} as Tenant;
const beta = {} as Tenant;
const created = { planIds: [] as string[] };

async function makeTenant(name: string): Promise<Tenant> {
  const user = await prisma.user.create({
    data: {
      email: `${name}-${suffix}@test.local`,
      passwordHash: "x",
      firstName: name,
      lastName: "Test"
    }
  });
  const plan = await prisma.plan.create({
    data: {
      code: `TESTFIN-${name}-${suffix}`,
      name: "Piano di prova",
      description: "Per i test finanziari.",
      priceCents: 0,
      interval: "CAMPAIGN",
      isPublic: false
    }
  });
  created.planIds.push(plan.id);
  const organization = await prisma.organization.create({
    data: {
      name: `Org ${name} ${suffix}`,
      type: OrganizationType.INDIVIDUAL,
      ownerUserId: user.id,
      members: { create: { userId: user.id, role: "OWNER", status: MembershipStatus.ACTIVE } },
      subscription: {
        create: {
          planId: plan.id,
          status: "TRIALING",
          trialEndsAt: new Date(Date.now() + 30 * 86_400_000)
        }
      },
      campaigns: {
        create: {
          name: `Campagna ${name} ${suffix}`,
          electionType: "MUNICIPAL",
          officeSought: "MUNICIPAL_COUNCILLOR",
          members: {
            create: {
              userId: user.id,
              role: CampaignRole.CANDIDATE,
              status: MembershipStatus.ACTIVE,
              joinedAt: new Date()
            }
          }
        }
      }
    },
    include: { campaigns: true }
  });
  return {
    userId: user.id,
    organizationId: organization.id,
    campaignId: organization.campaigns[0]!.id,
    planId: plan.id
  };
}

beforeAll(async () => {
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL non configurata: questo test richiede il database.");
  Object.assign(alfa, await makeTenant("alfa"));
  Object.assign(beta, await makeTenant("beta"));
});

afterAll(async () => {
  for (const tenant of [alfa, beta]) {
    if (!tenant.campaignId) continue;
    await prisma.auditLog.deleteMany({ where: { organizationId: tenant.organizationId } });
    await prisma.inKindContribution.deleteMany({ where: { campaignId: tenant.campaignId } });
    await prisma.contribution.deleteMany({ where: { campaignId: tenant.campaignId } });
    await prisma.expense.deleteMany({ where: { campaignId: tenant.campaignId } });
    /** Prodotti dalla rivalutazione che ogni scrittura finanziaria fa partire. */
    await prisma.complianceFinding.deleteMany({ where: { campaignId: tenant.campaignId } });
    await prisma.task.deleteMany({ where: { campaignId: tenant.campaignId } });
    await prisma.deadline.deleteMany({ where: { campaignId: tenant.campaignId } });
    await prisma.campaignSetup.deleteMany({ where: { campaignId: tenant.campaignId } });
    await prisma.campaignMember.deleteMany({ where: { campaignId: tenant.campaignId } });
    await prisma.campaign.deleteMany({ where: { id: tenant.campaignId } });
    await prisma.donor.deleteMany({ where: { organizationId: tenant.organizationId } });
    await prisma.supplier.deleteMany({ where: { organizationId: tenant.organizationId } });
    await prisma.subscription.deleteMany({ where: { organizationId: tenant.organizationId } });
    await prisma.organizationMember.deleteMany({
      where: { organizationId: tenant.organizationId }
    });
    await prisma.organization.deleteMany({ where: { id: tenant.organizationId } });
    await prisma.user.deleteMany({ where: { id: tenant.userId } });
  }
  await prisma.plan.deleteMany({ where: { id: { in: created.planIds } } });
  await prisma.$disconnect();
});

describe("l'anagrafica dei finanziatori non attraversa i confini", () => {
  /**
   * E' il dato piu' sensibile della piattaforma: l'elenco di chi finanzia un
   * candidato. Prima della correzione la tabella era comune a tutti i clienti.
   */
  it("ogni organizzazione vede solo i propri finanziatori", async () => {
    await createDonor(alfa.userId, alfa.organizationId, alfa.campaignId, {
      type: "INDIVIDUAL",
      firstName: "Anna",
      lastName: "Alfieri"
    });
    await createDonor(beta.userId, beta.organizationId, beta.campaignId, {
      type: "INDIVIDUAL",
      firstName: "Bruno",
      lastName: "Bernardi"
    });

    const visibleToAlfa = await listDonors(alfa.userId, alfa.organizationId);
    const visibleToBeta = await listDonors(beta.userId, beta.organizationId);

    expect(visibleToAlfa.map((donor) => donor.displayName)).toEqual(["Anna Alfieri"]);
    expect(visibleToBeta.map((donor) => donor.displayName)).toEqual(["Bruno Bernardi"]);
  });

  it("non si legge l'anagrafica di un'organizzazione di cui non si e' membri", async () => {
    await expect(listDonors(beta.userId, alfa.organizationId)).rejects.toMatchObject({
      code: "ORGANIZATION_ACCESS_DENIED"
    });
  });

  it("pretende un nome: nel rendiconto non entrano righe anonime", async () => {
    await expect(
      createDonor(alfa.userId, alfa.organizationId, alfa.campaignId, { type: "INDIVIDUAL" })
    ).rejects.toMatchObject({ code: "DONOR_NAME_REQUIRED" });
    await expect(
      createDonor(alfa.userId, alfa.organizationId, alfa.campaignId, { type: "COMPANY" })
    ).rejects.toMatchObject({ code: "DONOR_NAME_REQUIRED" });
  });
});

describe("aggregato per finanziatore", () => {
  it("somma le erogazioni dello stesso soggetto nell'anno", async () => {
    const donor = await createDonor(alfa.userId, alfa.organizationId, alfa.campaignId, {
      type: "INDIVIDUAL",
      firstName: "Mario",
      lastName: "Rossi"
    });
    const scope = {
      actorUserId: alfa.userId,
      organizationId: alfa.organizationId,
      campaignId: alfa.campaignId
    };

    for (const amount of ["1500.00", "900.00", "800.00"])
      await createContribution(scope, {
        donorId: donor.id,
        type: "MONEY",
        date: new Date("2027-04-10"),
        amount
      });

    const aggregates = await listDonorAggregates(
      alfa.userId,
      alfa.organizationId,
      alfa.campaignId,
      2027
    );
    const mario = aggregates.find((row) => row.displayName === "Mario Rossi");
    expect(mario).toMatchObject({ yearTotal: "3200.00", contributionCount: 3 });
  });

  /**
   * L'autofinanziamento e' denaro proprio, non un'erogazione di un terzo:
   * sommarlo renderebbe inutilizzabile la soglia dichiarativa per soggetto.
   */
  it("non conta l'autofinanziamento del candidato fra le erogazioni di terzi", async () => {
    const scope = {
      actorUserId: alfa.userId,
      organizationId: alfa.organizationId,
      campaignId: alfa.campaignId
    };
    await createContribution(scope, {
      type: "SELF_FINANCING",
      date: new Date("2027-04-12"),
      amount: "5000.00"
    });

    const aggregates = await listDonorAggregates(
      alfa.userId,
      alfa.organizationId,
      alfa.campaignId,
      2027
    );
    const total = aggregates.reduce((sum, row) => sum + Number(row.yearTotal), 0);
    expect(total).toBe(3200);

    const overview = await getFinanceOverview(scope);
    // L'autofinanziamento resta nelle entrate complessive: 3.200 + 5.000.
    expect(Number(overview.contributions)).toBe(8200);
  });

  it("tiene separati gli anni solari", async () => {
    const donor = await createDonor(alfa.userId, alfa.organizationId, alfa.campaignId, {
      type: "INDIVIDUAL",
      firstName: "Lucia",
      lastName: "Verdi"
    });
    const scope = {
      actorUserId: alfa.userId,
      organizationId: alfa.organizationId,
      campaignId: alfa.campaignId
    };
    await createContribution(scope, {
      donorId: donor.id,
      type: "MONEY",
      date: new Date("2026-12-20"),
      amount: "2000.00"
    });
    await createContribution(scope, {
      donorId: donor.id,
      type: "MONEY",
      date: new Date("2027-01-05"),
      amount: "2500.00"
    });

    const of2027 = await listDonorAggregates(
      alfa.userId,
      alfa.organizationId,
      alfa.campaignId,
      2027
    );
    const lucia2027 = of2027.find((row) => row.displayName === "Lucia Verdi");
    expect(lucia2027).toMatchObject({ yearTotal: "2500.00", campaignTotal: "4500.00" });

    const of2026 = await listDonorAggregates(
      alfa.userId,
      alfa.organizationId,
      alfa.campaignId,
      2026
    );
    expect(of2026.find((row) => row.displayName === "Lucia Verdi")?.yearTotal).toBe("2000.00");
  });
});

describe("spese e pagamenti sono due fatti distinti", () => {
  const scope = () => ({
    actorUserId: alfa.userId,
    organizationId: alfa.organizationId,
    campaignId: alfa.campaignId
  });

  it("una spesa registrata e' interamente da pagare", async () => {
    const supplier = await createSupplier(scope(), { name: `Tipografia ${suffix}` });
    await createExpense(scope(), {
      supplierId: supplier.id,
      expenseDate: new Date("2027-04-15"),
      description: "Stampa volantini",
      legalCategory: "PROPAGANDA_STAMPA",
      grossAmount: "10000.00",
      relevantAmountForLimit: "10000.00"
    });

    const overview = await getFinanceOverview(scope());
    expect(overview.expenses.gross).toBe("10000");
    expect(Number(overview.expenses.outstanding)).toBe(10000);
    expect(Number(overview.expenses.paid)).toBe(0);
  });

  it("un pagamento parziale lascia il residuo visibile", async () => {
    const expenses = await listExpenses(scope());
    const expense = expenses.find((row) => row.description === "Stampa volantini")!;
    await recordExpensePayment(scope(), expense.id, "4000.00");

    const after = (await listExpenses(scope())).find((row) => row.id === expense.id)!;
    expect(after).toMatchObject({
      paidAmount: "4000.00",
      outstandingAmount: "6000.00",
      status: "PARTIALLY_PAID"
    });
  });

  it("non accetta un pagamento superiore alla spesa", async () => {
    const expense = (await listExpenses(scope())).find(
      (row) => row.description === "Stampa volantini"
    )!;
    await expect(recordExpensePayment(scope(), expense.id, "9000.00")).rejects.toMatchObject({
      code: "PAYMENT_EXCEEDS_EXPENSE"
    });
  });

  it("saldata la spesa, il residuo si azzera", async () => {
    const expense = (await listExpenses(scope())).find(
      (row) => row.description === "Stampa volantini"
    )!;
    await recordExpensePayment(scope(), expense.id, "6000.00");
    const after = (await listExpenses(scope())).find((row) => row.id === expense.id)!;
    expect(after).toMatchObject({ outstandingAmount: "0.00", status: "PAID" });
  });
});

describe("beni e servizi ricevuti", () => {
  it("entrano nel totale e restano collegati a chi li ha forniti", async () => {
    const scope = {
      actorUserId: alfa.userId,
      organizationId: alfa.organizationId,
      campaignId: alfa.campaignId
    };
    const provider = await createDonor(alfa.userId, alfa.organizationId, alfa.campaignId, {
      type: "INDIVIDUAL",
      firstName: "Paolo",
      lastName: "Fotografo"
    });
    await createInKindContribution(scope, {
      providerId: provider.id,
      type: "Servizio fotografico",
      description: "Otto ore per il comizio",
      estimatedValue: "800.00",
      valuationMethod: "Preventivo di prestazione equivalente"
    });

    const overview = await getFinanceOverview(scope);
    expect(Number(overview.inKindServices)).toBe(800);

    const aggregates = await listDonorAggregates(
      alfa.userId,
      alfa.organizationId,
      alfa.campaignId,
      2027
    );
    expect(aggregates.find((row) => row.displayName === "Paolo Fotografo")?.inKindTotal).toBe(
      "800.00"
    );
  });
});
