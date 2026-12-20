import React, { useState } from "react";
import Link from "next/link";
import { usePosts } from "../../hooks/usePosts";
import { formatPostDate, postPath } from "../../lib/posts";
import { cn } from "../../lib/utils";
import { PostListProps } from "./types";

// A compact list of the newest posts (title and date), for a sidebar or a homepage section.
export const PostList: React.FC<PostListProps> = ({
  limit = 5,
  tag,
  className
}) => {
  const [perPage, setPerPage] = useState(limit);
  const { data, isLoading, isFetching, isError } = usePosts({ perPage, tag });

  if (isLoading) return <div role="status">Loading</div>;
  if (isError || !data?.data.length) return null;

  const more = data.meta.total_count > data.data.length && perPage < 50;

  return (
    <section className={cn("pb-5", className)}>
      <ul className="m-0 list-none space-y-3 p-0">
        {data.data.map((post) => (
          <li key={post.id}>
            <Link
              href={postPath(post.slug)}
              className="font-semibold hover:underline"
            >
              {post.title}
            </Link>
            {post.published_at ? (
              <time
                dateTime={post.published_at}
                className="block text-sm text-muted-foreground"
              >
                {formatPostDate(post.published_at)}
              </time>
            ) : null}
          </li>
        ))}
      </ul>
      {more && (
        <button
          type="button"
          onClick={() => setPerPage(Math.min(perPage + limit, 50))}
          disabled={isFetching}
          className="mt-3 text-sm underline"
        >
          {isFetching ? "Loading..." : "Show more"}
        </button>
      )}
    </section>
  );
};
