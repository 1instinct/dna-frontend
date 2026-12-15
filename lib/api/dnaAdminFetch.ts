/**
 * Server-only calls to dna-admin's admin service endpoints
 * (`/api/v1/admin/*`), e.g. the M7 review-summary endpoints.
 *
 * Auth (contract › "M7 AI summaries › Service endpoints"): the admin service
 * user's API key goes in `X-Spree-Token` (from `DNA_ADMIN_SERVICE_TOKEN`),
 * and no `Authorization` header is sent. Built on `dnaFetch`, so URLs, JSON handling and `DnaApiError` match.
 */
import { dnaFetch, DnaFetchOptions } from "./dnaFetch";

export class DnaAdminConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DnaAdminConfigError";
    Object.setPrototypeOf(this, DnaAdminConfigError.prototype);
  }
}

export const isDnaAdminServiceConfigured = (): boolean =>
  Boolean(process.env.DNA_ADMIN_SERVICE_TOKEN);

/** Per-request timeout for service calls. */
const ADMIN_REQUEST_TIMEOUT_MS = 30_000;

export type DnaAdminFetchOptions = Omit<
  DnaFetchOptions,
  "auth" | "bearerToken" | "reviewToken" | "formData"
>;

export async function dnaAdminFetch<T>(
  path: string,
  options: DnaAdminFetchOptions = {}
): Promise<T> {
  if (typeof window !== "undefined") {
    throw new DnaAdminConfigError("dnaAdminFetch is server-only.");
  }
  const serviceToken = process.env.DNA_ADMIN_SERVICE_TOKEN;
  if (!serviceToken) {
    throw new DnaAdminConfigError("DNA_ADMIN_SERVICE_TOKEN is not set.");
  }
  const { headers, signal, ...rest } = options;
  // The per-request timeout always applies; a caller's signal (e.g. a run
  // deadline shared by many requests) can end the request sooner.
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(signal?.reason);
  if (signal?.aborted) abortFromCaller();
  else signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timer = setTimeout(
    () => controller.abort(new DOMException("Timed out", "TimeoutError")),
    ADMIN_REQUEST_TIMEOUT_MS
  );
  try {
    return await dnaFetch<T>(path, {
      ...rest,
      auth: "none",
      signal: controller.signal,
      headers: {
        ...headers,
        "X-Spree-Token": serviceToken
      }
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}
