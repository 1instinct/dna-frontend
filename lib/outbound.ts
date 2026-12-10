// Products sold by another store (dna-admin's spree_outbound). The storefront API
// sends `outbound: { merchant, show_price, path }` for them; a backend without the
// extension sends nothing, so every product is an ordinary one. `path` is a redirect
// on the backend that counts the click, so links go to the backend's own URL.

export interface Outbound {
  merchant: string;
  showPrice: boolean;
  href: string;
}

const PATH = /^\/api\/v1\/outbound\/[^/?#]+$/;
const SOURCE = /^[a-z0-9_-]{1,32}$/;

export function outboundOf(
  product: { attributes?: unknown } | null | undefined,
  source?: string,
  apiUrl: string = process.env.NEXT_PUBLIC_SPREE_API_URL || ""
): Outbound | null {
  const raw = (product?.attributes as { outbound?: unknown } | undefined)
    ?.outbound as
    | { merchant?: unknown; show_price?: unknown; path?: unknown }
    | null
    | undefined;
  if (!raw || typeof raw.merchant !== "string") return null;
  if (typeof raw.path !== "string" || !PATH.test(raw.path)) return null;

  const query = source && SOURCE.test(source) ? `?src=${source}` : "";
  return {
    merchant: raw.merchant,
    showPrice: raw.show_price === true,
    href: `${apiUrl.replace(/\/+$/, "")}${raw.path}${query}`
  };
}
