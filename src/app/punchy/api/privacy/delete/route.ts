import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { absoluteUrl } from "@/lib/urls";

/** PIPEDA deletion: personal fields are anonymized; anonymous transaction totals stay. */
export async function POST(request: Request) {
  const form = await request.formData();
  const token = (form.get("token") ?? new URL(request.url).searchParams.get("token") ?? "").toString();
  const customer = await prisma.customer.findUnique({ where: { unsubscribeToken: token } });
  if (!customer) return NextResponse.redirect(absoluteUrl("/legal/privacy?deleted=0"), 303);
  const anon = `deleted-${customer.id.slice(-6)}@invalid.local`;
  await prisma.customer.update({
    where: { id: customer.id },
    data: {
      name: "Deleted customer", email: anon, phone: null, birthday: null,
      marketingConsent: false, consentSource: null, consentTimestamp: null, consentText: null,
    },
  });
  await prisma.auditLog.create({
    data: { businessId: customer.businessId, actorType: "customer", action: "privacy.delete", targetType: "Customer", targetId: customer.id },
  });
  return NextResponse.redirect(absoluteUrl("/legal/privacy?deleted=1"), 303);
}
