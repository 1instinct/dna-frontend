import { GetServerSideProps } from "next";
import { Layout } from "@components/Layout";
import { PostIndex } from "@components/Blog";
import { ServiceUnavailable } from "@components/404/ServiceUnavailable";
import { PostsPage, fetchPosts } from "@lib/posts";

interface BlogIndexProps {
  page: PostsPage | null;
  tag: string | null;
}

// Server-rendered so posts are in the HTML for search engines and link previews; a minute of
// shared caching keeps a busy index cheap and a new post shows up within it.
export const getServerSideProps: GetServerSideProps<BlogIndexProps> = async ({
  query,
  res
}) => {
  const tag = typeof query.tag === "string" && query.tag ? query.tag : null;
  const pageNumber = Math.max(1, parseInt(String(query.page || "1"), 10) || 1);
  try {
    const page = await fetchPosts({
      page: pageNumber,
      perPage: 12,
      tag: tag || undefined
    });
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300"
    );
    return { props: { page, tag } };
  } catch {
    res.statusCode = 503;
    res.setHeader("Retry-After", "30");
    res.setHeader("Cache-Control", "no-store");
    return { props: { page: null, tag } };
  }
};

export default function BlogIndex({ page, tag }: BlogIndexProps) {
  return (
    <Layout>
      {page ? <PostIndex page={page} tag={tag} /> : <ServiceUnavailable />}
    </Layout>
  );
}
