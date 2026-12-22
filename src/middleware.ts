import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, localeFromAcceptLanguage, type Locale } from "@/i18n/config";

const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? "https://punchy.kormexai.com";
const PUNCHY_HOST = process.env.PUNCHY_HOST ?? "punchy.kormexai.com";
const APP_HOST = process.env.APP_CHICLE_HOST ?? "app.chicle.ca";
const INTERNAL_PREFIX = "/punchy";
const LOCALE_COOKIE = "punchy_locale"; // host-only: never set a Domain attribute
const CSRF_COOKIE = "punchy_csrf";
const NON_PAGE = new Set(["/sitemap.xml", "/robots.txt", "/manifest.webmanifest", "/llms.txt", "/llms-full.txt", "/index.md"]);

function hostnameOf(request: NextRequest): string {
  return (request.headers.get("host") ?? "").toLowerCase().split(":")[0];
}

function isApiOrAsset(pathname: string): boolean {
  return pathname.startsWith("/api/") || pathname === "/api" || NON_PAGE.has(pathname);
}

/** 301 app.chicle.ca/punchy/* -> https://punchy.kormexai.com/* (canonical) */
function canonicalRedirect(pathname: string, search: string): NextResponse {
  const rest = pathname.slice(INTERNAL_PREFIX.length) || "/";
  const target = new URL(rest.startsWith("/") ? rest : `/${rest}`, PUBLIC_BASE);
  target.search = search;
  return NextResponse.redirect(target, 301);
}

function hostOnlyCookie(response: NextResponse, locale: Locale, csrf?: string, secure = true) {
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    httpOnly: false,
    sameSite: "lax",
    secure,
    maxAge: 60 * 60 * 24 * 365,
    // deliberately NO `domain`: cookie is host-only for punchy.kormexai.com
  });
  if (csrf) {
    response.cookies.set(CSRF_COOKIE, csrf, {
      path: "/", httpOnly: false, sameSite: "lax",
      secure, maxAge: 60 * 60 * 24 * 7,
      // no domain: host-only
    });
  }
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = hostnameOf(request);
  // Secure cookies only over real HTTPS; keeps localhost HTTP QA working.
  const secure = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";

  // 1. Canonical redirect for the legacy internal prefix on the app host.
  if (host === APP_HOST && (pathname === INTERNAL_PREFIX || pathname.startsWith(`${INTERNAL_PREFIX}/`))) {
    return canonicalRedirect(pathname, search);
  }

  // 2. Internal rewrite for the public host. No basePath is used anywhere.
  if (host === PUNCHY_HOST && !pathname.startsWith(INTERNAL_PREFIX)) {
    // English and French were retired on this host: keep old indexed URLs out of a 404.
    if (/^\/(en|fr)(\/|$)/.test(pathname)) {
      const rest = pathname.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
      return NextResponse.redirect(new URL(`${rest}${search}`, PUBLIC_BASE), 301);
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-punchy-public-path", `${pathname}${search}`);
    requestHeaders.set("x-punchy-public-host", host);

    if (isApiOrAsset(pathname)) {
      requestHeaders.set("x-punchy-locale", defaultLocale);
      return NextResponse.rewrite(new URL(`${INTERNAL_PREFIX}${pathname}${search}`, request.url), {
        request: { headers: requestHeaders },
      });
    }

    const parts = pathname.split("/").filter(Boolean);
    const prefix = parts[0];
    const saved = request.cookies.get(LOCALE_COOKIE)?.value;
    const csrf = request.cookies.get(CSRF_COOKIE) ? undefined : globalThis.crypto.randomUUID().replace(/-/g, "");
    const accept = localeFromAcceptLanguage(request.headers.get("accept-language"));

    let locale: Locale;
    let rest: string;
    if (isLocale(prefix) && prefix !== defaultLocale) {
      locale = prefix;
      rest = `/${parts.slice(1).join("/")}`;
      if (rest === "/") rest = "/";
    } else if (isLocale(prefix) && prefix === defaultLocale) {
      // English is unprefixed: /en/... -> /... (canonical)
      const res = NextResponse.redirect(new URL(`/${parts.slice(1).join("/")}${search}`, PUBLIC_BASE), 301);
      hostOnlyCookie(res, defaultLocale, csrf, secure);
      return res;
    } else {
      locale = isLocale(saved) ? saved : accept;
      rest = pathname;
      if (locale !== defaultLocale && !isLocale(saved)) {
        const res = NextResponse.redirect(new URL(`/${locale}${pathname === "/" ? "" : pathname}${search}`, PUBLIC_BASE), 307);
        hostOnlyCookie(res, locale, csrf, secure);
        return res;
      }
      // A saved FR/ES preference without a prefix -> redirect to the prefixed URL.
      if (locale !== defaultLocale) {
        const res = NextResponse.redirect(new URL(`/${locale}${pathname === "/" ? "" : pathname}${search}`, PUBLIC_BASE), 307);
        hostOnlyCookie(res, locale, csrf, secure);
        return res;
      }
    }

    requestHeaders.set("x-punchy-locale", locale);
    const internal = `/${[INTERNAL_PREFIX.slice(1), locale, ...rest.split("/").filter(Boolean)].join("/")}${rest === "/" ? "/" : ""}`;
    const rewriteUrl = new URL(`${internal}${search}`, request.url);
    const res = NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } });
    hostOnlyCookie(res, locale, csrf, secure);
    return res;
  }

  // 3. Direct internal access (dev server at localhost:3000/punchy/... or preview hosts).
  if (pathname === INTERNAL_PREFIX || pathname.startsWith(`${INTERNAL_PREFIX}/`)) {
    const parts = pathname.split("/").filter(Boolean);
    const raw = parts[1];
    const locale: Locale = isLocale(raw) ? raw : defaultLocale;
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-punchy-locale", locale);
    requestHeaders.set("x-punchy-public-path", `/${parts.slice(2).join("/")}${search}`);
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    const csrf = request.cookies.get(CSRF_COOKIE) ? undefined : globalThis.crypto.randomUUID().replace(/-/g, "");
    hostOnlyCookie(res, locale, csrf, secure);
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|_vercel|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|woff2?)).*)"],
};
