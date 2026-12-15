import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  isPrivatePage,
  redactSentryBreadcrumb,
  redactSentryEvent,
  redactTrackingUrl
} from "../../config/tracking";

const TOKEN = "Zx9-secret_Tok3n";

describe("redactTrackingUrl", () => {
  test("the review page, with or without origin, query and hash", () => {
    assert.equal(redactTrackingUrl(`/review/${TOKEN}`), "/review/[token]");
    assert.equal(
      redactTrackingUrl(`/review/${TOKEN}?item=1&rating=5`),
      "/review/[token]"
    );
    assert.equal(
      redactTrackingUrl(`https://shop.example.com/review/${TOKEN}?opt_out=1#x`),
      "https://shop.example.com/review/[token]#x"
    );
  });

  test("the review request API, including opt_out", () => {
    assert.equal(
      redactTrackingUrl(
        `https://admin.example.com/api/v1/review_requests/${TOKEN}`
      ),
      "https://admin.example.com/api/v1/review_requests/[token]"
    );
    assert.equal(
      redactTrackingUrl(`/api/v1/review_requests/${TOKEN}/opt_out`),
      "/api/v1/review_requests/[token]/opt_out"
    );
  });

  test("Next's data URL for the page", () => {
    assert.equal(
      redactTrackingUrl(`/_next/data/abc123build/review/${TOKEN}.json`),
      "/_next/data/abc123build/review/[token].json"
    );
    assert.equal(
      redactTrackingUrl(
        `https://shop.example.com/_next/data/b1/review/${TOKEN}.json?token=${TOKEN}&item=2`
      ),
      "https://shop.example.com/_next/data/b1/review/[token].json"
    );
  });

  test("inside free text, everywhere it appears", () => {
    const text = `GET https://admin.example.com/api/v1/review_requests/${TOKEN} after /review/${TOKEN}`;
    const redacted = redactTrackingUrl(text);
    assert.ok(!redacted.includes(TOKEN), redacted);
    assert.equal(
      redacted,
      "GET https://admin.example.com/api/v1/review_requests/[token] after /review/[token]"
    );
  });

  test("leaves other URLs and already redacted ones as they are", () => {
    [
      "/products/wrap-top",
      "https://admin.example.com/api/v1/products/9/reviews?page=2",
      "/api/v1/reviews/12/votes",
      "/account/reviews",
      "/review/[token]",
      "/_next/data/b1/review/[token].json",
      "/api/v1/review_requests/[token]/opt_out",
      ""
    ].forEach((url) => assert.equal(redactTrackingUrl(url), url));
  });

  test("isPrivatePage", () => {
    assert.equal(isPrivatePage("/review/[token]"), true);
    assert.equal(isPrivatePage("/reviews"), false);
  });
});

/** Mimics @sentry/core 7's Span: `description` is an accessor over `_name`. */
class FakeSpan {
  private _name: string;
  data: Record<string, unknown>;
  private _attributes: Record<string, unknown>;
  tags: Record<string, unknown> = {};
  constructor(name: string, data: Record<string, unknown>) {
    this._name = name;
    this.data = data;
    this._attributes = { "sentry.op": "http.client" };
  }
  get description() {
    return this._name;
  }
  set description(value: string) {
    this._name = value;
  }
  get attributes() {
    return this._attributes;
  }
  toJSON() {
    return {
      description: this._name,
      data: { ...this.data, ...this._attributes },
      tags: this.tags
    };
  }
}

describe("Sentry hooks", () => {
  test("transaction: request, name, breadcrumbs and child HTTP spans", () => {
    const apiUrl = `https://admin.example.com/api/v1/review_requests/${TOKEN}`;
    const span = new FakeSpan(`GET ${apiUrl}`, {
      url: apiUrl,
      "http.url": `${apiUrl}/opt_out`,
      "http.method": "GET",
      status: 200
    });
    const dataSpan = {
      description: `GET /_next/data/b1/review/${TOKEN}.json`,
      data: { url: `/_next/data/b1/review/${TOKEN}.json` }
    };
    const event = {
      type: "transaction",
      transaction: `/review/${TOKEN}`,
      request: {
        url: `https://shop.example.com/review/${TOKEN}?item=1`,
        headers: { Referer: `https://shop.example.com/review/${TOKEN}` }
      },
      tags: { url: `/review/${TOKEN}` },
      contexts: { trace: { data: { url: `/review/${TOKEN}` } } },
      breadcrumbs: [
        { category: "navigation", data: { from: `/review/${TOKEN}`, to: "/" } },
        { category: "fetch", data: { url: apiUrl, method: "POST" } }
      ],
      spans: [span, dataSpan]
    };

    const result = redactSentryEvent(event);
    assert.equal(result, event, "returns the same event");
    assert.ok(
      !JSON.stringify(result).includes(TOKEN),
      JSON.stringify(result, null, 2)
    );
    assert.equal(
      span.description,
      "GET https://admin.example.com/api/v1/review_requests/[token]"
    );
    assert.equal(span.data.status, 200);
    assert.equal(span.data["http.method"], "GET");
    assert.equal(event.request.url, "https://shop.example.com/review/[token]");
    assert.equal(event.transaction, "/review/[token]");
  });

  test("error events keep everything that isn't a token", () => {
    const event = {
      message: "boom",
      transaction: "/products/[slug]",
      request: { url: "https://shop.example.com/products/wrap-top?x=1" }
    };
    assert.deepEqual(
      redactSentryEvent({ ...event, request: { ...event.request } }),
      event
    );
    assert.equal(redactSentryEvent(null), null);
  });

  test("breadcrumbs: url, from, to and message", () => {
    const crumb = redactSentryBreadcrumb({
      category: "xhr",
      message: `POST /api/v1/review_requests/${TOKEN}/opt_out`,
      data: {
        url: `/api/v1/review_requests/${TOKEN}/opt_out`,
        status_code: 200
      }
    });
    assert.equal(crumb.message, "POST /api/v1/review_requests/[token]/opt_out");
    assert.deepEqual(crumb.data, {
      url: "/api/v1/review_requests/[token]/opt_out",
      status_code: 200
    });
    const nav = redactSentryBreadcrumb({
      category: "navigation",
      data: { from: "/", to: `/review/${TOKEN}?rating=5` }
    });
    assert.deepEqual(nav.data, { from: "/", to: "/review/[token]" });
  });
});
