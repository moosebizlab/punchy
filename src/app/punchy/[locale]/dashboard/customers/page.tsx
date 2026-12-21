import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { computeState, type TxLike } from "@/lib/rewards";
import { localeLabels, type Locale } from "@/i18n/config";

export default async function CustomersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "dashboard.customers" });
  const customers = await prisma.customer.findMany({
    where: { businessId: ctx.business.id }, orderBy: { createdAt: "desc" }, take: 200,
    include: { transactions: true },
  });
  return (
    <>
      <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
      {customers.length === 0 ? <p className="muted">{t("empty")}</p> : (
        <div className="scroll-x panel"><table>
          <thead><tr>
            <th>{t("colName")}</th><th>{t("colEmail")}</th><th>{t("colLanguage")}</th>
            <th>{t("colStamps")}</th><th>{t("colPoints")}</th><th>{t("colJoined")}</th><th>{t("colConsent")}</th>
          </tr></thead>
          <tbody>{customers.map((c) => {
            const s = computeState(c.transactions as unknown as TxLike[]);
            return <tr key={c.id}>
              <td>{c.name}</td><td>{c.email}</td><td>{localeLabels[c.preferredLocale as Locale]}</td>
              <td>{s.stamps}</td><td>{s.points}</td><td>{formatDate(c.createdAt, locale as Locale)}</td>
              <td>{c.marketingConsent ? "✓" : "—"}</td>
            </tr>;
          })}</tbody>
        </table></div>
      )}
    </>
  );
}
