export const GA_TRACKING_CODE = process.env.NEXT_PUBLIC_GA_TRACKING_CODE;
export const GA_DEBUG_MODE = process.env.NEXT_PUBLIC_GA_DEBUG_MODE;
export const FB_PIXEL_ID = process.env.NEXT_PUBLIC_FB_PIXEL_ID;

// Pages whose URL carries a secret (the review link token from review request emails). Their
// URLs are redacted before any tracker sees them, and third-party pixels don't load on them
// (pages/_document.tsx).
export const PRIVATE_PAGE_PREFIXES = ["/review/"];

export const isPrivatePage = (path: string): boolean =>
  PRIVATE_PAGE_PREFIXES.some((prefix) => path.startsWith(prefix));

// A review link token: anything up to the next path, query or fragment
// delimiter (or the end of a quoted URL in free text). `[` and `]` are left
// out so an already redacted `[token]` stays as it is.
const TOKEN = "[^/?#\\s\"'<>\\[\\]]+";
// The query after a token, also dropped (Next's data URLs may repeat it).
const QUERY = "(?:\\?[^#\\s\"'<>]*)?";

/**
 * Where a review link token shows up in a URL, anywhere in a string (a URL,
 * or text such as a span description `GET https://…/review_requests/abc`):
 * - the page, `/review/<token>?item=1`
 * - Next's data URL for it, `/_next/data/<build>/review/<token>.json?…`
 * - dna-admin's API, `/api/v1/review_requests/<token>` and `…/opt_out`
 */
const TOKEN_URL_PATTERNS: Array<[RegExp, string]> = [
  [
    new RegExp(`(/_next/data/[^/?#\\s]+/review/)${TOKEN}?\\.json${QUERY}`, "g"),
    "$1[token].json"
  ],
  [new RegExp(`(/review_requests/)${TOKEN}`, "g"), "$1[token]"],
  [new RegExp(`(/review/)${TOKEN}${QUERY}`, "g"), "$1[token]"]
];

/**
 * `/review/abc123?item=1` → `/review/[token]`, and the same for the page's
 * data URL and the review request API (see TOKEN_URL_PATTERNS). Other text is
 * unchanged.
 */
export const redactTrackingUrl = (url: string): string =>
  TOKEN_URL_PATTERNS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    url
  );

type Bag = Record<string, unknown>;

const redactValue = (value: unknown): unknown =>
  typeof value === "string" ? redactTrackingUrl(value) : value;

/** Redacts the string values of an object in place (one level deep). */
const redactBag = (bag: unknown) => {
  if (!bag || typeof bag !== "object") return;
  const record = bag as Bag;
  Object.keys(record).forEach((key) => {
    const value = record[key];
    const redacted = redactValue(value);
    if (redacted !== value) record[key] = redacted;
  });
};

/** A breadcrumb's message and data (`url`, `from`, `to`), in place. */
const redactBreadcrumbFields = (breadcrumb: Bag) => {
  if (typeof breadcrumb.message === "string") {
    breadcrumb.message = redactTrackingUrl(breadcrumb.message);
  }
  redactBag(breadcrumb.data);
};

/**
 * A span's description, data, attributes and tags, in place. Works on the
 * SDK's Span objects (whose `description` is an accessor) and on plain
 * serialized spans alike.
 */
const redactSpan = (span: unknown) => {
  if (!span || typeof span !== "object") return;
  const record = span as Bag;
  const description = record.description;
  if (typeof description === "string") {
    const redacted = redactTrackingUrl(description);
    if (redacted !== description) record.description = redacted;
  }
  redactBag(record.data);
  redactBag(record.attributes);
  redactBag(record.tags);
};

/**
 * `beforeSend` / `beforeSendTransaction` for sentry.*.config.ts: redacts a
 * review link token (redactTrackingUrl) wherever Sentry would carry it: the
 * request URL, query string and headers (Referer), the transaction name, the
 * event's breadcrumbs, its tags and trace data, and every child span's
 * description and data (e.g. an http.client span for
 * `/api/v1/review_requests/<token>`).
 */
export const redactSentryEvent = <T>(event: T): T => {
  if (!event || typeof event !== "object") return event;
  const record = event as unknown as Bag;
  const request = record.request as Bag | undefined;
  if (request && typeof request === "object") {
    // url and query_string (a string, or an object of params).
    redactBag(request);
    redactBag(request.query_string);
    redactBag(request.headers);
  }
  if (typeof record.transaction === "string") {
    record.transaction = redactTrackingUrl(record.transaction);
  }
  redactBag(record.tags);
  const trace = (record.contexts as Bag | undefined)?.trace as Bag | undefined;
  if (trace && typeof trace === "object") redactBag(trace.data);
  if (Array.isArray(record.breadcrumbs)) {
    (record.breadcrumbs as unknown[]).forEach((crumb) => {
      if (crumb && typeof crumb === "object")
        redactBreadcrumbFields(crumb as Bag);
    });
  }
  if (Array.isArray(record.spans))
    (record.spans as unknown[]).forEach(redactSpan);
  return event;
};

/** `beforeBreadcrumb`: navigation, fetch and xhr breadcrumbs carry URLs. */
export const redactSentryBreadcrumb = <T>(breadcrumb: T): T => {
  if (breadcrumb && typeof breadcrumb === "object") {
    redactBreadcrumbFields(breadcrumb as unknown as Bag);
  }
  return breadcrumb;
};

export enum Action {
  PRESS_ENTER = "press-enter",
  SELECT_SUGGESTION = "select-suggestion",
  VIEW_PRODUCT = "view-product"
}

export enum Category {
  SEARCH_BAR = "search-bar",
  PRODUCT_DETAIL = "product-detail"
}

const TRACKING_ON = process.env.NEXT_PUBLIC_TRACKING !== "off";
const TRACKING_VERBOSE = process.env.NEXT_PUBLIC_TRACKING_VERBOSE === "on";

const TRACKING_GA_ON = process.env.NEXT_PUBLIC_TRACKING_PROVIDER_GA !== "off";
const TRACKING_KM_ON = process.env.NEXT_PUBLIC_TRACKING_PROVIDER_KM !== "off";

type TrackingEvent = {
  action: string;
  category: string;
  label?: string;
};

interface TrackingProvider {
  getName(): string;
  isActive(): boolean;
  trackPageview(url: string): void;
  trackEvent({ action, category, label }: TrackingEvent): void;
}

const googleAnalyticsProvider: TrackingProvider = {
  getName: (): string => {
    return "Google Analytics 4";
  },

  isActive: (): boolean => {
    return TRACKING_GA_ON;
  },

  trackPageview: (url: string): void => {
    if (typeof window !== "undefined") {
      window.gtag("config", GA_TRACKING_CODE, {
        page_path: url
      });
    }
  },

  trackEvent: ({ action, category, label }: TrackingEvent): void => {
    if (typeof window !== "undefined") {
      window.gtag("event", action, {
        event_category: category,
        event_label: label,
        value: 0
      });
    }
  }
};

const trackingProviders: Array<TrackingProvider> = [googleAnalyticsProvider];

export const trackPageview = (url: string): void => {
  if (!TRACKING_ON) {
    return;
  }

  for (const provider of trackingProviders) {
    if (provider.isActive()) {
      if (TRACKING_VERBOSE) {
        console.log(
          provider.getName() + " - trackPageview",
          redactTrackingUrl(url)
        );
      }

      provider.trackPageview(redactTrackingUrl(url));
    }
  }
};

export const trackEvent = ({
  action,
  category,
  label
}: TrackingEvent): void => {
  if (!TRACKING_ON) {
    return;
  }

  for (const provider of trackingProviders) {
    if (provider.isActive()) {
      if (TRACKING_VERBOSE) {
        console.log(provider.getName() + " - trackEvent", {
          action,
          category,
          label
        });
      }

      provider.trackEvent({ action, category, label });
    }
  }
};
