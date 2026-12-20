import React from "react";
import Link from "next/link";
import { cn } from "@lib/utils";
import { PostSummary, formatPostDate, postPath } from "@lib/posts";

// A post in the index grid. The title is the link; its ::after covers the card.
export const PostCard: React.FC<{ post: PostSummary; featured?: boolean }> = ({
  post,
  featured
}) => {
  const image = post.featured_image;
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground ring-offset-background has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring",
        featured && "md:col-span-2 md:flex-row"
      )}
    >
      {image ? (
        <div
          className={cn(
            "relative aspect-[16/9] overflow-hidden bg-muted",
            featured && "md:aspect-auto md:w-3/5"
          )}
        >
          <img
            src={image.widescreen_url || image.large_url || image.url}
            alt={image.alt || ""}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
      ) : null}
      <div
        className={cn("flex flex-1 flex-col gap-3 p-5", featured && "md:p-8")}
      >
        {post.tags.length ? (
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {post.tags.slice(0, 3).join(" · ")}
          </p>
        ) : null}
        <h2
          className={cn(
            "font-title leading-tight",
            featured ? "text-2xl md:text-3xl" : "text-xl"
          )}
        >
          <Link
            href={postPath(post.slug)}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {post.title}
          </Link>
        </h2>
        {post.excerpt ? (
          <p className="line-clamp-3 text-muted-foreground">{post.excerpt}</p>
        ) : null}
        <p className="mt-auto text-sm text-muted-foreground">
          {post.published_at ? (
            <time dateTime={post.published_at}>
              {formatPostDate(post.published_at)}
            </time>
          ) : null}
          {post.published_at ? " · " : ""}
          {post.reading_minutes} min read
        </p>
      </div>
    </article>
  );
};
