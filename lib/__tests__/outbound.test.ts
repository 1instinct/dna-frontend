import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { outboundOf } from "../outbound";

const API = "https://api.example.com/";
const product = (outbound?: unknown) => ({ attributes: { outbound } });
const link = {
  merchant: "Example Store",
  show_price: false,
  path: "/api/v1/outbound/mug"
};

describe("outboundOf", () => {
  test("an ordinary product, or an older backend, has none", () => {
    assert.equal(outboundOf(product(null), undefined, API), null);
    assert.equal(outboundOf(product(), undefined, API), null);
    assert.equal(outboundOf(undefined, undefined, API), null);
  });

  test("links to the backend redirect", () => {
    assert.deepEqual(outboundOf(product(link), undefined, API), {
      merchant: "Example Store",
      showPrice: false,
      href: "https://api.example.com/api/v1/outbound/mug"
    });
  });

  test("adds a plain source label and drops anything else", () => {
    const href = (src: string) => outboundOf(product(link), src, API)?.href;
    assert.match(href("grid") || "", /\?src=grid$/);
    assert.doesNotMatch(href("a b&c") || "", /\?/);
  });

  test("refuses a path that isn't the redirect", () => {
    const bad = { ...link, path: "//evil.example.com" };
    assert.equal(outboundOf(product(bad), undefined, API), null);
  });
});
