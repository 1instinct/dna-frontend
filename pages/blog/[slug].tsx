import { GetServerSideProps } from "next";
import { Layout } from "@components/Layout";
import { PostArticle } from "@components/Blog";
import { ServiceUnavailable } from "@components/404/ServiceUnavailable";
import { Post, PostNotFoundError, fetchPost } from "@lib/posts";

interface BlogPostProps {
  post: Post | null;
  siteUrl: string | null;
}

// One post, server-rendered. ?preview=<token> (the admin's Preview button) shows a draft or a
// scheduled post to whoever holds the link; those responses are never cached or indexed.
export const getServerSideProps: GetServerSideProps<BlogPostProps> = async ({
  params,
  query,
  res
}) => {
  const slug = String(params?.slug || "");
  const preview =
    typeof query.preview === "string" && query.preview
      ? query.preview
      : undefined;
  try {
    const post = await fetchPost(slug, { preview });
    res.setHeader(
      "Cache-Control",
      preview
        ? "private, no-store"
        : "public, s-maxage=60, stale-while-revalidate=300"
    );
    return {
      props: { post, siteUrl: process.env.NEXT_PUBLIC_SITE_URL || null }
    };
  } catch (error) {
    if (error instanceof PostNotFoundError) {
      res.setHeader("X-Robots-Tag", "noindex");
      return { notFound: true };
    }
    res.statusCode = 503;
    res.setHeader("Retry-After", "30");
    res.setHeader("Cache-Control", "no-store");
    return { props: { post: null, siteUrl: null } };
  }
};

export default function BlogPost({ post, siteUrl }: BlogPostProps) {
  return (
    <Layout>
      {post ? (
        <PostArticle post={post} siteUrl={siteUrl || undefined} />
      ) : (
        <ServiceUnavailable />
      )}
    </Layout>
  );
}
