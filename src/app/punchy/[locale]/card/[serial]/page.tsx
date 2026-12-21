import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { verifyWebCardKey } from "@/lib/web-card-key";
import { computeState, rewardReady, type CardRules, type TxLike } from "@/lib/rewards";
import { formatDateTime } from "@/lib/format";
import { qrDataUrl } from "@/lib/qr";
import { CardPreview } from "@/components/CardPreview";
import { walletAvailability } from "@/lib/wallet/availability";
import type { Locale } from "@/i18n/config";

export default async function WebCardPage({ params, searchParams }: {
  params: Promise<{ locale: string; serial: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { locale: raw, serial } = await params;
  const { k } = await searchParams;
  const locale = raw as Locale;
  if (!verifyWebCardKey(serial, k)) notFound();
  const pass = await prisma.pass.findUnique({
    where: { serialNumber: serial },
    include: { customer: true, card: { include: { texts: true } }, business: true },
  });
  if (!pass) notFound();
  const t = await getTranslations({ locale, namespace: "card" });
  const join = await getTranslations({ locale, namespace: "join" });
  const walletT = await getTranslations({ locale, namespace: "wallet" });
  const availability = walletAvailability();
  const rows = await prisma.transaction.findMany({
    where: { businessId: pass.businessId, customerId: pass.customerId, cardId: pass.cardId },
    orderBy: { createdAt: "desc" }, take: 20,
  });
  const state = computeState([...rows].reverse() as unknown as TxLike[]);
  const rules = pass.card.rules as unknown as CardRules;
  const ready = rewardReady(rules, state);
  const text = pass.card.texts.find((x) => x.locale === locale) ?? pass.card.texts.find((x) => x.locale === pass.card.defaultLocale);
  const qr = await qrDataUrl(serial);
  const design = pass.card.design as Record<string, string>;

  return (
    <div className="container" style={{ padding: "40px 0" }}>
      <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
      <div className="grid-2">
        <div>
          <CardPreview
            businessName={pass.business.name} cardName={pass.card.name}
            brandColor={design.brandColor ?? pass.business.brandColor}
            stamps={state.stamps} required={rules.stampsRequired ?? 10}
            rewardText={text?.rewardDescription ?? ""} locale={locale}
          />
          {ready && <div className="notice notice-ok"><strong>{t("rewardReady")}</strong><p>{t("rewardReadyBody")}</p></div>}
          <div className="panel" style={{ marginTop: 18 }}>
            <p className="small"><strong>{t("member")}:</strong> {pass.customer.name}</p>
            <p className="small"><strong>{t("points")}:</strong> {state.points}</p>
            <p className="small muted">{t("lastUpdate")}: {formatDateTime(pass.lastUpdatedAt, locale)}</p>
          </div>
        </div>
        <div>
          <div className="qr-box"><img src={qr} alt={t("showQr")} /></div>
          <h3 style={{ marginTop: 22 }}>{join("walletTitle")}</h3>
          <div className="row">
            {availability.apple
              ? <a className="btn btn-primary" href={`/api/wallet/download?serial=${encodeURIComponent(serial)}&wallet=APPLE&k=${encodeURIComponent(k ?? "")}`}>{join("apple")}</a>
              : <span className="btn btn-quiet" aria-disabled="true" title={walletT("appleDisabled")}>{join("apple")} · {walletT("appleComingSoon")}</span>}
            <a className="btn btn-ghost" href={`/api/wallet/google?serial=${encodeURIComponent(serial)}&k=${encodeURIComponent(k ?? "")}`}>{join("google")}</a>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>{join("webFallback")}</p>
          {!availability.apple && <p className="small muted">{walletT("appleDisabled")}</p>}
          <h3 style={{ marginTop: 28 }}>{t("historyTitle")}</h3>
          {rows.length === 0 ? <p className="muted">{t("noHistory")}</p> : (
            <div className="scroll-x"><table><tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{formatDateTime(r.createdAt, locale)}</td>
                  <td>{t(`tx.${r.type}` as "tx.STAMP")}</td>
                  <td>{r.voidedBy ? "—" : r.balanceAfter}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 24 }}>{join("poweredBy")}</p>
    </div>
  );
}