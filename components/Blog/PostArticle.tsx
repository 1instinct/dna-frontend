import React from "react";
import Head from "next/head";
import Link from "next/link";
import { BlockRenderer } from "@components/Blocks";
import { POSTS_PATH, Post, formatPostDate, postPath } from "@lib/posts";
import { PostProduct } from "./PostProduct";

export interface PostArticleProps {
  post: Post;
  /** The storefront's own address (NEXT_PUBLIC_SITE_URL), for the canonical link. */
  siteUrl?: string;
}

// JSON-LD goes in a <script>, so "<" is escaped to keep "</script>" in a title from closing it.
const jsonLd = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c");

export const PostArticle: React.FC<PostArticleProps> = ({ post, siteUrl }) => {
  const siteTitle = process.env.NEXT_PUBLIC_SITE_TITLE || "";
  const canonical = siteUrl
    ? `${siteUrl.replace(/\/$/, "")}${postPath(post.slug)}`
    : null;
  const image = post.featured_image;
  const shareImage = image?.widescreen_url || image?.large_url || image?.url;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 md:py-16">
      <Head>
        <title>
          {siteTitle ? `${post.meta_title} | ${siteTitle}` : post.meta_title}
        </title>
        {post.meta_description ? (
          <meta name="description" content={post.meta_description} />
        ) : null}
        <meta property="og:type" content="article" />
        <meta property="og:title" content={post.meta_title} />
        {post.meta_description ? (
          <meta property="og:description" content={post.meta_description} />
        ) : null}
        {shareImage ? <meta property="og:image" content={shareImage} /> : null}
        {shareImage ? (
          <meta name="twitter:card" content="summary_large_image" />
        ) : null}
        {post.published_at ? (
          <meta property="article:published_time" content={post.published_at} />
        ) : null}
        {canonical && !post.preview ? (
          <link rel="canonical" href={canonical} />
        ) : null}
        {post.preview ? (
          <meta name="robots" content="noindex,nofollow" />
        ) : null}
        {!post.preview ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: jsonLd({
                "@context": "https://schema.org",
                "@type": "BlogPosting",
                headline: post.title,
                description: post.meta_description || undefined,
                image: shareImage || undefined,
                datePublished: post.published_at || undefined,
                dateModified: post.updated_at || undefined,
                author: post.author?.name
                  ? { "@type": "Person", name: post.author.name }
                  : undefined,
                mainEntityOfPage: canonical || undefined
              })
            }}
          />
        ) : null}
      </Head>

      {post.preview ? (
        <p
          role="status"
          className="mb-8 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
        >
          Preview: this post isn&apos;t published yet. Only people with this
          link can see it.
        </p>
      ) : null}

      <nav
        aria-label="Breadcrumb"
        className="mb-6 text-sm text-muted-foreground"
      >
        <Link href={POSTS_PATH} className="hover:underline">
          {process.env.NEXT_PUBLIC_BLOG_TITLE || "Journal"}
        </Link>
      </nav>

      <header className="mb-10">
        <h1 className="font-title text-3xl leading-tight md:text-5xl">
          {post.title}
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          {post.author?.name ? <span>By {post.author.name} · </span> : null}
          {post.published_at ? (
            <time dateTime={post.published_at}>
              {formatPostDate(post.published_at)}
            </time>
          ) : null}
          {post.published_at ? " · " : ""}
          {post.reading_minutes} min read
        </p>
      </header>

      {image ? (
        <figure className="mb-10 md:-mx-16">
          <img
            src={image.widescreen_url || image.large_url || image.url}
            alt={image.alt || ""}
            className="h-auto w-full rounded-lg"
          />
        </figure>
      ) : null}

      <BlockRenderer
        blocks={post.content.blocks}
        renderProduct={(slug) => <PostProduct slug={slug} />}
      />

      {post.tags.length ? (
        <footer className="mt-12 flex flex-wrap gap-2 border-t border-border pt-6">
          {post.tags.map((tag) => (
            <Link
              key={tag}
              href={`${POSTS_PATH}?tag=${encodeURIComponent(tag)}`}
              className="rounded-full border border-border px-3 py-1 text-sm hover:bg-accent"
            >
              {tag}
            </Link>
          ))}
        </footer>
      ) : null}
    </main>
  );
};
