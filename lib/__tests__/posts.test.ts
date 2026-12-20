import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  PostNotFoundError,
  embedAllowed,
  fetchPost,
  fetchPosts,
  formatPostDate,
  headingIds,
  inline,
  plainText,
  postsUrl,
  safeHref
} from "../posts";
import type { PostBlock } from "../posts";

const respond = (status: number, body: unknown) => async (url: string) => {
  calls.push(url);
  return new Response(JSON.stringify(body), { status });
};
let calls: string[] = [];

describe("posts api", () => {
  test("postsUrl adds only the filters given", () => {
    assert.equal(
      postsUrl("https://api.example.com"),
      "https://api.example.com/api/v1/posts"
    );
    assert.equal(
      postsUrl("https://api.example.com", {
        page: 2,
        perPage: 6,
        tag: "news & events",
        search: "garden"
      }),
      "https://api.example.com/api/v1/posts?page=2&per_page=6&tag=news+%26+events&search=garden"
    );
    assert.equal(postsUrl("x", { page: 1 }), "x/api/v1/posts");
  });

  test("fetchPosts returns the page and tolerates a missing meta", async () => {
    calls = [];
    const page = await fetchPosts(
      { tag: "a" },
      {
        base: "https://api.example.com",
        fetcher: respond(200, { data: [{ id: 1 }] })
      }
    );
    assert.equal(page.data.length, 1);
    assert.equal(page.meta.total_count, 0);
    assert.deepEqual(calls, ["https://api.example.com/api/v1/posts?tag=a"]);

    await assert.rejects(
      fetchPosts({}, { base: "x", fetcher: respond(500, {}) }),
      /500/
    );
  });

  test("fetchPost passes the preview token and maps 404 to PostNotFoundError", async () => {
    calls = [];
    const post = await fetchPost("hello world", {
      preview: "a/b",
      base: "https://api.example.com",
      fetcher: respond(200, { data: { id: 1, title: "Hi", content: null } })
    });
    assert.deepEqual(calls, [
      "https://api.example.com/api/v1/posts/hello%20world?preview=a%2Fb"
    ]);
    assert.deepEqual(post.content, { version: 1, blocks: [] });

    await assert.rejects(
      fetchPost("gone", { base: "x", fetcher: respond(404, {}) }),
      PostNotFoundError
    );
    await assert.rejects(
      fetchPost("x", { base: "x", fetcher: respond(502, {}) }),
      /502/
    );
  });
});

describe("posts helpers", () => {
  test("safeHref keeps http(s), mailto, paths and anchors only", () => {
    assert.equal(safeHref("https://example.com/a"), "https://example.com/a");
    assert.equal(safeHref(" /about "), "/about");
    assert.equal(safeHref("mailto:hi@example.com"), "mailto:hi@example.com");
    assert.equal(safeHref("#top"), "#top");
    assert.equal(safeHref("javascript:alert(1)"), null);
    assert.equal(safeHref("//evil.example.com"), null);
    assert.equal(safeHref("data:text/html,x"), null);
    assert.equal(safeHref(null), null);
  });

  test("embedAllowed needs https and a listed host", () => {
    assert.equal(embedAllowed("https://www.youtube.com/embed/abc"), true);
    assert.equal(embedAllowed("http://www.youtube.com/embed/abc"), false);
    assert.equal(embedAllowed("https://evil.example.com/frame"), false);
    assert.equal(embedAllowed("not a url"), false);
  });

  test("inline opens outside links safely and leaves site links alone", () => {
    assert.equal(
      inline('<a href="https://example.com">x</a> <a href="/about">y</a>')
        .__html,
      '<a href="https://example.com" rel="noopener noreferrer" target="_blank">x</a> <a href="/about">y</a>'
    );
    assert.equal(inline(null).__html, "");
  });

  test("plainText strips tags and entities", () => {
    assert.equal(
      plainText("<b>Fish</b>&nbsp;&amp; chips<br>today"),
      "Fish & chips today"
    );
  });

  test("headingIds are slugs, unique within the post", () => {
    const blocks = [
      { id: "a", type: "heading", data: { text: "Our <b>Plan</b>", level: 2 } },
      { id: "b", type: "paragraph", data: { text: "x" } },
      { id: "c", type: "heading", data: { text: "Our plan", level: 3 } },
      { id: "d", type: "heading", data: { text: "!!!", level: 2 } }
    ] as PostBlock[];
    assert.deepEqual(headingIds(blocks), {
      a: "our-plan",
      c: "our-plan-2",
      d: "section"
    });
  });

  test("formatPostDate is a long date, blank when missing", () => {
    assert.equal(
      formatPostDate("2026-03-05T12:00:00Z", "en-US"),
      "March 5, 2026"
    );
    assert.equal(formatPostDate(null), "");
    assert.equal(formatPostDate("nope"), "");
  });
});
