import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import { canExport } from "@/lib/capabilities";

export default async function TransactionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "dashboard.transactions" });
  const cardT = await getTranslations({ locale: locale as Locale, namespace: "card.tx" });
  const ex = await getTranslations({ locale: locale as Locale, namespace: "export" });
  const rows = await prisma.transaction.findMany({
    where: { businessId: ctx.business.id }, orderBy: { createdAt: "desc" }, take: 200,
    include: { customer: true, staff: true },
  });
  return (
    <>
      <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
      {canExport(ctx.ent)
        ? <a className="btn btn-quiet" href={`/api/export/transactions?lang=${locale}`}>{ex("downloadTransactions")}</a>
        : <p className="small muted">{ex("upgrade")}</p>}
      {rows.length === 0 ? <p className="muted">{t("empty")}</p> : (
        <div className="scroll-x panel"><table>
          <thead><tr><th>{t("colDate")}</th><th>{t("colCustomer")}</th><th>{t("colType")}</th><th>{t("colAmount")}</th><th>{t("colBalance")}</th><th>{t("colStaff")}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}>
            <td>{formatDateTime(r.createdAt, locale as Locale)}</td><td>{r.customer.name}</td>
            <td>{cardT(r.type as "STAMP")}{r.voidedBy ? " (—)" : ""}</td>
            <td>{r.amount}</td><td>{r.balanceAfter}</td><td>{r.staff?.name ?? "—"}</td>
          </tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}
