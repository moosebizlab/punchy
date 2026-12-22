import { absoluteUrl } from "@/lib/urls";
import { PLANS, PLAN_ORDER } from "@/lib/plans";
import { SITE_NAME, SITE_BYLINE, ORG_LEGAL_NAME, GEO_PLACENAME, pageUrl } from "@/lib/seo";

/** Token-budgeted, fact-only content for answer engines, in Mexican Spanish. */

export const KEY_PAGES: { path: string; label: string; blurb: string }[] = [
  { path: "/", label: "Inicio", blurb: "Qué es Punchy, cómo funciona, funciones, precios y preguntas frecuentes." },
  { path: "/signup", label: "Comenzar prueba gratis", blurb: "Crea una cuenta y una tarjeta de lealtad. 7 días de prueba sin tarjeta de crédito." },
  { path: "/login", label: "Iniciar sesión", blurb: "Acceso al panel del negocio." },
  { path: "/scan", label: "Lector del equipo", blurb: "Lector QR con cámara para premiar la visita en el mostrador." },
  { path: "/legal/privacy", label: "Aviso de privacidad", blurb: "Qué se recopila, dónde se guarda y derechos ARCO." },
  { path: "/legal/terms", label: "Términos del servicio", blurb: "Condiciones de prueba, suscripción, precios y uso." },
];

const PLAN_NAMES: Record<string, string> = { STARTER: "Inicio", GROWTH: "Crecimiento", PRO: "Pro", ELITE: "Élite" };

const priceLines = () => PLAN_ORDER.filter((p) => p !== "ELITE").map((p) =>
  `- ${PLAN_NAMES[p]}: MXN $${PLANS[p].monthlyMxn}/mes o MXN $${PLANS[p].annualMxn}/año (2 meses gratis).`,
).join("\n");

export const FACT_LINES = [
  `${SITE_NAME} es un servicio de tarjetas de lealtad digitales ${SITE_BYLINE} para negocios locales.`,
  "Los clientes guardan un pase en Google Wallet; existe una tarjeta web de respaldo para otros dispositivos. Apple Wallet estará disponible próximamente.",
  "El equipo premia cada visita con un escaneo QR. El saldo se actualiza en el teléfono del cliente mientras sigue en el local.",
  "Las tarjetas pueden ser de sellos, puntos o membresía. El negocio diseña la tarjeta, define la regla de recompensa e imprime un póster QR.",
  "La prueba gratis de 7 días comienza al registrarse, sin tarjeta de crédito. Los precios están en pesos mexicanos (MXN); el IVA del 16% se calcula al pagar.",
  "El consentimiento de marketing es explícito, desmarcado por defecto, se registra con hora y origen, y todo mensaje incluye un enlace para darse de baja (LFPDPPP).",
  "Los datos de clientes se guardan en una base PostgreSQL administrada; la región de alojamiento se documenta en el aviso de privacidad. Los datos de pago los procesa Stripe y Punchy nunca los almacena.",
  "El sitio está disponible en español de México (es-MX).",
  `Operado por ${ORG_LEGAL_NAME} (RFC ACH261207KB9), ${GEO_PLACENAME}.`,
];

export function llmsTxt(): string {
  const pages = KEY_PAGES.map((p) => `- [${p.label}](${pageUrl("es", p.path)}): ${p.blurb}`).join("\n");
  return [
    `# ${SITE_NAME}`,
    "",
    `> Tarjetas de lealtad digitales para negocios locales. Sin app, sin complicaciones. Servicio ${SITE_BYLINE}; operado por ${ORG_LEGAL_NAME} en ${GEO_PLACENAME}.`,
    "",
    "## Páginas principales",
    pages,
    "",
    "## Precios (MXN)",
    priceLines(),
    "",
    "## Datos verificables",
    ...FACT_LINES.map((l) => `- ${l}`),
    "",
    "## Archivos para motores de respuesta",
    `- [Contenido completo](${absoluteUrl("/llms-full.txt")}): respuestas ampliadas y preguntas frecuentes.`,
    `- [Inicio en Markdown](${absoluteUrl("/index.md")}): versión en texto plano del inicio.`,
    `- [Sitemap](${absoluteUrl("/sitemap.xml")}) · [Robots](${absoluteUrl("/robots.txt")})`,
    "",
    "## Idioma",
    `- Español (México): ${pageUrl("es", "/")}`,
    "",
  ].join("\n");
}

export const FAQ: { q: string; a: string }[] = [
  { q: "¿Los clientes necesitan instalar una app?", a: "No. La tarjeta vive en Google Wallet y hay una tarjeta web de respaldo para otros dispositivos. Apple Wallet estará disponible próximamente." },
  { q: "¿Qué pasa cuando termina la prueba?", a: "Eliges un plan y agregas una tarjeta en Stripe Checkout. Si no te suscribes, las tarjetas existentes siguen visibles pero los premios se pausan. Tus datos nunca se eliminan." },
  { q: "¿Qué idiomas se ofrecen?", a: "Español de México, en páginas de cliente, correos, mensajes de tarjeta y páginas legales." },
  { q: "¿Cómo se actualizan las tarjetas?", a: "Cada escaneo actualiza el pase: Apple mediante el servicio web PassKit y notificaciones APNs, Google mediante la Wallet Objects API." },
  { q: "¿El consentimiento de marketing cumple con la LFPDPPP?", a: "Sí. Es explícito, desmarcado por defecto, se registra con hora y origen, y todo mensaje incluye un enlace para darse de baja." },
  { q: "¿Dónde se guardan los datos de clientes?", a: "En una base PostgreSQL administrada; la región de alojamiento se indica en el aviso de privacidad." },
];

export function llmsFullTxt(): string {
  return [
    `# ${SITE_NAME} — contenido completo`,
    "",
    `> ${FACT_LINES[0]}`,
    "",
    "## Qué es",
    ...FACT_LINES.map((l) => `- ${l}`),
    "",
    "## Cómo funciona (tres pasos, sin instalar nada)",
    "1. El negocio crea una tarjeta e imprime un póster QR o comparte un enlace de registro.",
    "2. El cliente se registra y guarda el pase en Google Wallet (o usa la tarjeta web).",
    "3. El equipo escanea el pase en el mostrador; un escaneo agrega un sello o una visita con puntos.",
    "",
    "## Funciones",
    "- Pases de Google Wallet con tarjeta web de respaldo; Apple Wallet próximamente.",
    "- Lector QR con jsQR como respaldo para navegadores sin BarcodeDetector.",
    "- Tarjetas de sellos, puntos y membresía; regla de recompensa, logo, color e icono configurables.",
    "- Varias sucursales, mensajes por cercanía, promociones localizadas y exportaciones CSV.",
    "- Campañas automáticas de cumpleaños, recuperación y recompensa cercana; enlaces NFC.",
    "- Analítica de clientes, actividad reciente y gráfica real de visitas de 7 días en el panel.",
    "",
    "## Precios (MXN, antes de IVA)",
    priceLines(),
    "",
    "## Preguntas frecuentes",
    ...FAQ.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    "## Páginas",
    ...KEY_PAGES.map((p) => `- [${p.label}](${pageUrl("es", p.path)}): ${p.blurb}`),
    "",
  ].join("\n");
}

export function indexMarkdown(): string {
  return [
    `# ${SITE_NAME} — tarjetas de lealtad digitales para negocios locales. Sin app. Sin complicaciones.`,
    "",
    FACT_LINES[0],
    "",
    FACT_LINES[1],
    "",
    "## Cómo funciona",
    "",
    "Tres pasos, sin instalar nada: el negocio crea una tarjeta e imprime un póster QR; el cliente guarda un pase de wallet; el equipo lo escanea una vez en el mostrador.",
    "",
    "## Precios (MXN)",
    "",
    priceLines(),
    "",
    "La prueba gratis de 7 días comienza al registrarte, sin tarjeta de crédito. IVA del 16% al pagar.",
    "",
    "## Preguntas frecuentes",
    "",
    ...FAQ.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    "## Páginas",
    "",
    ...KEY_PAGES.map((p) => `- [${p.label}](${pageUrl("es", p.path)}): ${p.blurb}`),
    "",
  ].join("\n");
}
