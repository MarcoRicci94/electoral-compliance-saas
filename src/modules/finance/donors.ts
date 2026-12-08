import { Decimal } from "@prisma/client/runtime/library";
import { ContributionStatus, ContributionType, DonorType, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { requireCampaignPermission, requireOrganizationMember } from "@/modules/access/service";
import { requireWriteEntitlement } from "@/modules/billing/service";

/**
 * Anagrafica dei finanziatori.
 *
 * I finanziatori appartengono all'organizzazione che li ha registrati e non
 * sono mai condivisi fra clienti diversi: l'elenco di chi finanzia un candidato
 * e' il dato piu' sensibile che questa piattaforma custodisce.
 *
 * L'aggregato per soggetto e per anno solare non e' un dettaglio contabile: gli
 * obblighi dichiarativi sono parametrati a quanto un soggetto eroga nell'anno,
 * non alla singola erogazione. Tre versamenti da mille euro dello stesso
 * sostenitore contano come tremila, e sono esattamente il caso che sfugge a chi
 * tiene i conti su un foglio.
 */

const ZERO = new Decimal(0);

export type DonorInput = {
  type: DonorType;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  taxCode?: string;
  vatNumber?: string;
  address?: string;
  email?: string;
  pec?: string;
};

export type DonorSummary = {
  id: string;
  type: DonorType;
  displayName: string;
  taxCode: string | null;
  vatNumber: string | null;
  isCompany: boolean;
};

export type DonorAggregate = DonorSummary & {
  /** Totale erogato nell'anno solare indicato, escluso l'autofinanziamento. */
  yearTotal: string;
  /** Totale erogato in questa campagna, a qualunque anno appartenga. */
  campaignTotal: string;
  contributionCount: number;
  inKindTotal: string;
  year: number;
};

export function donorDisplayName(donor: {
  type: DonorType;
  firstName?: string | null;
  lastName?: string | null;
  companyName?: string | null;
}): string {
  if (donor.type === DonorType.INDIVIDUAL)
    return [donor.firstName, donor.lastName].filter(Boolean).join(" ").trim() || "Senza nome";
  return donor.companyName?.trim() || "Senza denominazione";
}

function toSummary(donor: {
  id: string;
  type: DonorType;
  firstName: string | null;
  lastName: string | null;
  companyName: string | null;
  taxCode: string | null;
  vatNumber: string | null;
}): DonorSummary {
  return {
    id: donor.id,
    type: donor.type,
    displayName: donorDisplayName(donor),
    taxCode: donor.taxCode,
    vatNumber: donor.vatNumber,
    isCompany: donor.type === DonorType.COMPANY
  };
}

/**
 * Un finanziatore persona fisica senza nome, o una societa' senza denominazione,
 * non sono registrabili: comparirebbero nel rendiconto come righe anonime.
 */
function validate(input: DonorInput) {
  if (input.type === DonorType.INDIVIDUAL && !input.lastName?.trim())
    throw new HttpError(422, "DONOR_NAME_REQUIRED", "Indica almeno il cognome del finanziatore.");
  if (input.type !== DonorType.INDIVIDUAL && !input.companyName?.trim())
    throw new HttpError(
      422,
      "DONOR_NAME_REQUIRED",
      "Indica la denominazione del soggetto che eroga il contributo."
    );
}

export async function createDonor(
  actorUserId: string,
  organizationId: string,
  campaignId: string,
  input: DonorInput
) {
  await requireCampaignPermission(actorUserId, organizationId, campaignId, "finance:write");
  await requireWriteEntitlement(organizationId);
  validate(input);

  return prisma.$transaction(async (tx) => {
    const donor = await tx.donor.create({
      data: {
        organizationId,
        type: input.type,
        firstName: input.firstName?.trim() || null,
        lastName: input.lastName?.trim() || null,
        companyName: input.companyName?.trim() || null,
        taxCode: input.taxCode?.trim().toUpperCase() || null,
        vatNumber: input.vatNumber?.trim() || null,
        address: input.address?.trim() || null,
        email: input.email?.trim().toLowerCase() || null,
        pec: input.pec?.trim().toLowerCase() || null
      }
    });
    await tx.auditLog.create({
      data: {
        organizationId,
        campaignId,
        userId: actorUserId,
        action: "DONOR_CREATED",
        entityType: "Donor",
        entityId: donor.id,
        afterJson: {
          type: donor.type,
          displayName: donorDisplayName(donor)
        } as Prisma.InputJsonValue
      }
    });
    return toSummary(donor);
  });
}

export async function listDonors(
  actorUserId: string,
  organizationId: string,
  query?: string
): Promise<DonorSummary[]> {
  await requireOrganizationMember(actorUserId, organizationId);
  const trimmed = query?.trim();
  const rows = await prisma.donor.findMany({
    where: {
      organizationId,
      ...(trimmed
        ? {
            OR: [
              { lastName: { contains: trimmed, mode: "insensitive" } },
              { firstName: { contains: trimmed, mode: "insensitive" } },
              { companyName: { contains: trimmed, mode: "insensitive" } }
            ]
          }
        : {})
    },
    orderBy: [{ lastName: "asc" }, { companyName: "asc" }],
    take: 100
  });
  return rows.map(toSummary);
}

/**
 * Aggregato per finanziatore sulla campagna indicata.
 *
 * L'autofinanziamento del candidato e' escluso dal totale annuo: e' denaro
 * proprio, non un'erogazione di un terzo, e sommarlo renderebbe la soglia
 * dichiarativa inutilizzabile.
 */
export async function listDonorAggregates(
  actorUserId: string,
  organizationId: string,
  campaignId: string,
  year = new Date().getUTCFullYear()
): Promise<DonorAggregate[]> {
  await requireCampaignPermission(actorUserId, organizationId, campaignId, "finance:read");

  const [donors, contributions, inKind] = await Promise.all([
    prisma.donor.findMany({ where: { organizationId } }),
    prisma.contribution.findMany({
      where: {
        campaignId,
        status: ContributionStatus.CONFIRMED,
        deletedAt: null,
        donorId: { not: null },
        type: { not: ContributionType.SELF_FINANCING }
      },
      select: { donorId: true, date: true, amount: true }
    }),
    prisma.inKindContribution.groupBy({
      by: ["providerId"],
      where: { campaignId, status: "CONFIRMED", providerId: { not: null } },
      _sum: { estimatedValue: true }
    })
  ]);

  const campaignTotals = new Map<string, Decimal>();
  const yearTotals = new Map<string, Decimal>();
  const counts = new Map<string, number>();
  for (const row of contributions) {
    const id = row.donorId!;
    campaignTotals.set(id, (campaignTotals.get(id) ?? ZERO).plus(row.amount));
    counts.set(id, (counts.get(id) ?? 0) + 1);
    if (row.date.getUTCFullYear() === year)
      yearTotals.set(id, (yearTotals.get(id) ?? ZERO).plus(row.amount));
  }
  const inKindTotals = new Map(
    inKind.map((row) => [row.providerId!, row._sum.estimatedValue ?? ZERO])
  );

  return donors
    .map((donor) => ({
      ...toSummary(donor),
      year,
      yearTotal: (yearTotals.get(donor.id) ?? ZERO).toFixed(2),
      campaignTotal: (campaignTotals.get(donor.id) ?? ZERO).toFixed(2),
      inKindTotal: (inKindTotals.get(donor.id) ?? ZERO).toFixed(2),
      contributionCount: counts.get(donor.id) ?? 0
    }))
    .filter((donor) => donor.contributionCount > 0 || donor.inKindTotal !== "0.00")
    .sort((a, b) => Number(b.yearTotal) - Number(a.yearTotal));
}

/** Verifica che il finanziatore appartenga all'organizzazione prima di collegarlo. */
export async function requireDonorInOrganization(donorId: string, organizationId: string) {
  const donor = await prisma.donor.findFirst({
    where: { id: donorId, organizationId },
    select: { id: true, type: true }
  });
  if (!donor)
    throw new HttpError(404, "DONOR_NOT_FOUND", "Finanziatore non trovato in questa anagrafica");
  return donor;
}
