import assert from "node:assert/strict";
import { describe, test } from "node:test";
import React from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";

import { BlockRenderer } from "../../components/Blocks/BlockRenderer";
import type { PostBlock } from "../posts";

// react-dom/server's types pull a second copy of @types/react (see chatWidget.test.tsx).
const renderToStaticMarkup = renderMarkup as unknown as (
  element: React.ReactNode
) => string;

const render = (blocks: unknown[], props = {}) =>
  renderToStaticMarkup(
    <BlockRenderer blocks={blocks as PostBlock[]} {...props} />
  );

describe("BlockRenderer", () => {
  test("renders text blocks with their inline HTML", () => {
    const html = render([
      {
        id: "1",
        type: "heading",
        data: { text: "Why <em>now</em>", level: 2 }
      },
      {
        id: "2",
        type: "paragraph",
        data: { text: 'Read <a href="https://example.com">this</a>.' }
      },
      {
        id: "3",
        type: "list",
        data: { style: "ordered", items: ["One", "<b>Two</b>"] }
      },
      {
        id: "4",
        type: "quote",
        data: { text: "Clean water", caption: "A neighbour" }
      },
      { id: "5", type: "divider", data: {} },
      {
        id: "6",
        type: "callout",
        data: { title: "Note", message: "Bring boots", tone: "warning" }
      }
    ]);
    assert.match(html, /<h2 id="why-now"[^>]*>Why <em>now<\/em><\/h2>/);
    assert.match(
      html,
      /<a href="https:\/\/example.com" rel="noopener noreferrer" target="_blank">this<\/a>/
    );
    assert.match(html, /<ol[^>]*><li>One<\/li><li><b>Two<\/b><\/li><\/ol>/);
    assert.match(html, /<blockquote[^>]*>Clean water<\/blockquote>/);
    assert.match(html, /— A neighbour/);
    assert.match(html, /<hr/);
    assert.match(html, /role="note"/);
  });

  test("code is text, never HTML", () => {
    const html = render([
      {
        id: "1",
        type: "code",
        data: { code: "<script>x()</script>", language: "html" }
      }
    ]);
    assert.match(html, /&lt;script&gt;x\(\)&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<script>/);
  });

  test("images, galleries and tables", () => {
    const html = render([
      {
        id: "1",
        type: "image",
        data: {
          url: "https://cdn.example.com/a.jpg",
          alt: "A sunset",
          caption: "At dawn",
          width: "full"
        }
      },
      {
        id: "2",
        type: "image",
        data: {
          url: "javascript:alert(1)",
          alt: "x",
          caption: "",
          width: "normal"
        }
      },
      {
        id: "3",
        type: "gallery",
        data: {
          columns: 2,
          images: [
            { url: "/b.jpg", alt: "B" },
            { url: "/c.jpg", alt: "", caption: "C cap" }
          ]
        }
      },
      {
        id: "4",
        type: "table",
        data: {
          with_headings: true,
          content: [
            ["Year", "Count"],
            ["2025", "12"]
          ]
        }
      }
    ]);
    assert.match(
      html,
      /<img src="https:\/\/cdn.example.com\/a.jpg" alt="A sunset"/
    );
    assert.doesNotMatch(html, /javascript:/);
    assert.match(
      html,
      /alt="C cap"/,
      "a missing alt falls back to the caption"
    );
    assert.match(html, /<th scope="col"[^>]*>Year<\/th>/);
    assert.match(html, /<td[^>]*>12<\/td>/);
  });

  test("embeds load only from allowed hosts", () => {
    const html = render([
      {
        id: "1",
        type: "embed",
        data: {
          service: "youtube",
          embed: "https://www.youtube.com/embed/abc",
          width: 640,
          height: 360,
          caption: "Talk"
        }
      },
      {
        id: "2",
        type: "embed",
        data: {
          service: "x",
          embed: "https://evil.example.com/frame",
          caption: ""
        }
      }
    ]);
    assert.match(
      html,
      /<iframe src="https:\/\/www.youtube.com\/embed\/abc" title="Talk"/
    );
    assert.match(html, /aspect-ratio:640 \/ 360/);
    assert.doesNotMatch(html, /evil/);
  });

  test("buttons need a safe link; products use the slot or a link", () => {
    const html = render([
      {
        id: "1",
        type: "button",
        data: {
          text: "Donate",
          url: "https://example.com/give",
          style: "primary"
        }
      },
      {
        id: "2",
        type: "button",
        data: { text: "Bad", url: "javascript:x", style: "primary" }
      },
      { id: "3", type: "product", data: { slug: "tote" } }
    ]);
    assert.match(
      html,
      /<a href="https:\/\/example.com\/give"[^>]*rel="noopener noreferrer"[^>]*>Donate<\/a>/
    );
    assert.doesNotMatch(html, /Bad/);
    assert.match(html, /href="\/tote"/);

    const slotted = render(
      [{ id: "3", type: "product", data: { slug: "tote" } }],
      {
        renderProduct: (slug: string) => <span data-product={slug} />
      }
    );
    assert.match(slotted, /data-product="tote"/);
  });

  test("an unknown block type renders nothing", () => {
    assert.doesNotMatch(
      render([{ id: "1", type: "hologram", data: { x: 1 } }]),
      /hologram/
    );
  });
});
