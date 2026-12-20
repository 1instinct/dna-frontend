import React from "react";
import Link from "next/link";
import Head from "next/head";
import { cn } from "@lib/utils";
import { POSTS_PATH, PostsPage } from "@lib/posts";
import { PostCard } from "./PostCard";

export interface PostIndexProps {
  page: PostsPage;
  tag?: string | null;
  title?: string;
}

const pageHref = (page: number, tag?: string | null) => {
  const params = new URLSearchParams();
  if (tag) params.set("tag", tag);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return `${POSTS_PATH}${qs ? `?${qs}` : ""}`;
};

// The posts index: tag filter, a grid with the newest post large on the first page, and paging.
export const PostIndex: React.FC<PostIndexProps> = ({
  page,
  tag,
  title = process.env.NEXT_PUBLIC_BLOG_TITLE || "Journal"
}) => {
  const { data: posts, meta } = page;
  const siteTitle = process.env.NEXT_PUBLIC_SITE_TITLE || "";
  const heading = tag ? `${title}: ${tag}` : title;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 md:py-16">
      <Head>
        <title>{siteTitle ? `${heading} | ${siteTitle}` : heading}</title>
        <meta property="og:title" content={heading} />
        {meta.page > 1 || tag ? (
          <meta name="robots" content="noindex,follow" />
        ) : null}
      </Head>

      <h1 className="mb-6 font-title text-3xl md:text-4xl">{heading}</h1>

      {meta.tags.length ? (
        <nav aria-label="Topics" className="mb-10 flex flex-wrap gap-2">
          {[null, ...meta.tags].map((t) => {
            const current = (t || null) === (tag || null);
            return (
              <Link
                key={t || "all"}
                href={pageHref(1, t)}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  current
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:bg-accent"
                )}
              >
                {t || "All"}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {posts.length ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, i) => (
            <PostCard
              key={post.id}
              post={post}
              featured={i === 0 && meta.page === 1}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">Nothing here yet.</p>
      )}

      {meta.total_pages > 1 ? (
        <nav
          aria-label="Pages"
          className="mt-12 flex items-center justify-between"
        >
          {meta.page > 1 ? (
            <Link
              href={pageHref(meta.page - 1, tag)}
              rel="prev"
              className="underline"
            >
              Newer posts
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">
            Page {meta.page} of {meta.total_pages}
          </span>
          {meta.page < meta.total_pages ? (
            <Link
              href={pageHref(meta.page + 1, tag)}
              rel="next"
              className="underline"
            >
              Older posts
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </main>
  );
};
