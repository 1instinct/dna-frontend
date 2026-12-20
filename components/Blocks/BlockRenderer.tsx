import React from "react";
import Link from "next/link";
import { cn } from "../../lib/utils";
import {
  PostBlock,
  PostImage,
  embedAllowed,
  headingIds,
  inline,
  plainText,
  safeHref
} from "../../lib/posts";

// Renders a post's block document (lib/posts PostBlock) with Tailwind theme tokens only, so a
// fork restyles it through its theme. A type this build doesn't know renders nothing, so an
// older storefront keeps working when the backend adds one.
//
// The product block is a slot: pass renderProduct to show a product card (the blog page passes
// PostProduct, which loads it from Spree); without it the block is a plain link.

export interface BlockRendererProps {
  blocks: PostBlock[];
  className?: string;
  renderProduct?: (slug: string) => React.ReactNode;
}

const widthClass = {
  normal: "",
  wide: "md:-mx-16",
  full: "md:-mx-32 lg:-mx-48"
};

const toneClass = {
  info: "border-primary/40 bg-primary/5",
  success: "border-green-600/40 bg-green-600/5",
  warning: "border-amber-500/50 bg-amber-500/10",
  danger: "border-destructive/50 bg-destructive/5"
};

const Figure: React.FC<{
  image: PostImage;
  caption?: string;
  className?: string;
  imgClassName?: string;
}> = ({ image, caption, className, imgClassName }) => {
  const src = safeHref(image.url);
  if (!src) return null;
  return (
    <figure className={cn("my-8", className)}>
      <img
        src={src}
        alt={image.alt || plainText(caption)}
        loading="lazy"
        className={cn("h-auto w-full rounded-md", imgClassName)}
      />
      {caption ? (
        <figcaption
          className="mt-2 text-center text-sm text-muted-foreground"
          dangerouslySetInnerHTML={inline(caption)}
        />
      ) : null}
    </figure>
  );
};

export const Block: React.FC<{
  block: PostBlock;
  headingId?: string;
  renderProduct?: (slug: string) => React.ReactNode;
}> = ({ block, headingId, renderProduct }) => {
  switch (block.type) {
    case "paragraph":
      return (
        <p
          className="my-5 leading-relaxed"
          dangerouslySetInnerHTML={inline(block.data.text)}
        />
      );

    case "heading": {
      const level = [2, 3, 4].includes(block.data.level) ? block.data.level : 2;
      const Tag = `h${level}` as "h2" | "h3" | "h4";
      const size = {
        2: "mt-12 text-2xl md:text-3xl",
        3: "mt-10 text-xl md:text-2xl",
        4: "mt-8 text-lg md:text-xl"
      }[level];
      return (
        <Tag
          id={headingId}
          className={cn("mb-3 scroll-mt-24 font-title leading-tight", size)}
          dangerouslySetInnerHTML={inline(block.data.text)}
        />
      );
    }

    case "list": {
      const ListTag = block.data.style === "ordered" ? "ol" : "ul";
      return (
        <ListTag
          className={cn(
            "my-5 space-y-2 pl-6",
            block.data.style === "ordered" ? "list-decimal" : "list-disc"
          )}
        >
          {(block.data.items || []).map((item, i) => (
            <li key={i} dangerouslySetInnerHTML={inline(item)} />
          ))}
        </ListTag>
      );
    }

    case "quote":
      return (
        <figure className="my-8 border-l-4 border-primary pl-6">
          <blockquote
            className="text-xl italic leading-relaxed"
            dangerouslySetInnerHTML={inline(block.data.text)}
          />
          {block.data.caption ? (
            <figcaption
              className="mt-2 text-sm text-muted-foreground"
              dangerouslySetInnerHTML={inline(`— ${block.data.caption}`)}
            />
          ) : null}
        </figure>
      );

    case "image":
      return (
        <Figure
          image={block.data}
          caption={block.data.caption}
          className={widthClass[block.data.width] || ""}
        />
      );

    case "gallery": {
      const cols = {
        2: "sm:grid-cols-2",
        3: "sm:grid-cols-3",
        4: "sm:grid-cols-2 md:grid-cols-4"
      }[block.data.columns || 3];
      return (
        <div className={cn("my-8 grid grid-cols-1 gap-3", cols)}>
          {(block.data.images || []).map((image, i) => (
            <Figure
              key={i}
              image={image}
              caption={image.caption}
              className="my-0"
              imgClassName="aspect-square object-cover"
            />
          ))}
        </div>
      );
    }

    case "embed": {
      if (!embedAllowed(block.data.embed)) return null;
      const ratio =
        block.data.width && block.data.height
          ? `${block.data.width} / ${block.data.height}`
          : "16 / 9";
      return (
        <figure className="my-8">
          <div
            className="relative w-full overflow-hidden rounded-md bg-muted"
            style={{ aspectRatio: ratio }}
          >
            <iframe
              src={block.data.embed}
              title={
                plainText(block.data.caption) ||
                `${block.data.service || "Embedded"} content`
              }
              className="absolute inset-0 h-full w-full"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
            />
          </div>
          {block.data.caption ? (
            <figcaption
              className="mt-2 text-center text-sm text-muted-foreground"
              dangerouslySetInnerHTML={inline(block.data.caption)}
            />
          ) : null}
        </figure>
      );
    }

    case "code":
      return (
        <pre className="my-6 overflow-x-auto rounded-md bg-muted p-4 text-sm">
          <code data-language={block.data.language || undefined}>
            {block.data.code}
          </code>
        </pre>
      );

    case "divider":
      return <hr className="my-12 border-border" />;

    case "callout":
      return (
        <aside
          className={cn(
            "my-8 rounded-md border-l-4 p-4",
            toneClass[block.data.tone] || toneClass.info
          )}
          role="note"
        >
          {block.data.title ? (
            <p
              className="mb-1 font-semibold"
              dangerouslySetInnerHTML={inline(block.data.title)}
            />
          ) : null}
          <p dangerouslySetInnerHTML={inline(block.data.message)} />
        </aside>
      );

    case "table": {
      const rows = block.data.content || [];
      const head = block.data.with_headings ? rows[0] : null;
      const body = block.data.with_headings ? rows.slice(1) : rows;
      return (
        <div className="my-8 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            {head ? (
              <thead>
                <tr>
                  {head.map((cell, i) => (
                    <th
                      key={i}
                      scope="col"
                      className="border-b-2 border-border p-2 font-semibold"
                      dangerouslySetInnerHTML={inline(cell)}
                    />
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {body.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td
                      key={c}
                      className="border-b border-border p-2 align-top"
                      dangerouslySetInnerHTML={inline(cell)}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case "button": {
      const href = safeHref(block.data.url);
      if (!href) return null;
      const external = /^https?:/i.test(href);
      return (
        <p className="my-8">
          <a
            href={href}
            className={cn(
              "inline-flex items-center rounded-md px-5 py-3 font-semibold !no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              block.data.style === "secondary"
                ? "border border-input bg-background hover:bg-accent hover:text-accent-foreground"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
            {...(external
              ? { rel: "noopener noreferrer", target: "_blank" }
              : {})}
          >
            {block.data.text || href}
          </a>
        </p>
      );
    }

    case "product":
      if (!block.data.slug) return null;
      return (
        <div className="my-8">
          {renderProduct ? (
            renderProduct(block.data.slug)
          ) : (
            <Link
              href={`/${encodeURIComponent(block.data.slug)}`}
              className="underline"
            >
              View product
            </Link>
          )}
        </div>
      );

    default:
      return null;
  }
};

export const BlockRenderer: React.FC<BlockRendererProps> = ({
  blocks,
  className,
  renderProduct
}) => {
  const ids = headingIds(blocks || []);
  return (
    <div
      className={cn(
        "text-lg text-foreground [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_mark]:bg-yellow-200/70 [&_mark]:px-0.5",
        className
      )}
    >
      {(blocks || []).map((block) => (
        <Block
          key={block.id}
          block={block}
          headingId={ids[block.id]}
          renderProduct={renderProduct}
        />
      ))}
    </div>
  );
};
