import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { FinanceConsole, type FinanceData } from "@/components/finance/finance-console";
import { getSession } from "@/modules/auth/session";
import { getEntitlements } from "@/modules/billing/service";
import { getCampaign } from "@/modules/campaigns/service";
import { EXPENSE_CATEGORIES } from "@/modules/finance/categories";
import { listDonorAggregates } from "@/modules/finance/donors";
import {
  getFinanceOverview,
  listContributions,
  listExpenses,
  listInKindContributions,
  listSuppliers
} from "@/modules/finance/service";
import { getCampaignCalculations } from "@/modules/rules/service";

export default async function FinancePage({
  params
}: {
  params: Promise<{ organizationId: string; campaignId: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { organizationId, campaignId } = await params;

  const campaign = await getCampaign(session.userId, organizationId, campaignId);
  if (!campaign) notFound();

  const scope = { actorUserId: session.userId, organizationId, campaignId };
  const [overview, contributions, expenses, inKind, donors, suppliers, calculations, entitlements] =
    await Promise.all([
      getFinanceOverview(scope),
      listContributions(scope),
      listExpenses(scope),
      listInKindContributions(scope),
      listDonorAggregates(session.userId, organizationId, campaignId),
      listSuppliers(session.userId, organizationId),
      getCampaignCalculations(session.userId, organizationId, campaignId),
      getEntitlements(organizationId)
    ]);

  const initial: FinanceData = {
    overview,
    contributions,
    expenses,
    inKind,
    donors,
    suppliers,
    calculations
  };

  return (
    <DashboardShell>
      <header>
        <Link className="text-sm text-blue-800 underline" href="/dashboard">
          ← Le tue campagne
        </Link>
        <p className="mt-4 text-sm text-slate-500">Finanze</p>
        <h1 className="text-3xl font-semibold">{campaign.name}</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Registra qui spese, contributi e beni ricevuti man mano che accadono. Il rendiconto si
          costruisce da questi dati, invece di essere ricostruito a fine campagna.
        </p>
      </header>

      <div className="mt-8">
        <FinanceConsole
          campaignId={campaignId}
          canWrite={entitlements.canWrite}
          categories={EXPENSE_CATEGORIES.map((category) => ({
            code: category.code,
            label: category.label,
            relevantForLimit: category.relevantForLimit
          }))}
          initial={initial}
          organizationId={organizationId}
          writeBlockedReason={entitlements.reason}
        />
      </div>
    </DashboardShell>
  );
}
