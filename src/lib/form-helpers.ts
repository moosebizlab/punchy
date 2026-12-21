import "server-only";
import { cookies } from "next/headers";
import { newCsrfToken } from "./csrf";
import { CSRF_COOKIE } from "./auth";

/** Reads the host-only CSRF cookie set by middleware (or generates one for direct internal access). */
export async function csrfTokenForForm(): Promise<string> {
  const store = await cookies();
  return store.get(CSRF_COOKIE)?.value ?? newCsrfToken();
}
