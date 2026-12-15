import { GetServerSideProps } from "next";
import { QueryClient } from "react-query";
import { ProductDetails } from "../components/ProductDetails";
import { ServiceUnavailable } from "../components/404/ServiceUnavailable";
import { Layout } from "@components/Layout";
import { resolveSlug } from "../lib/slugRoute";
import { QueryKeys } from "../hooks/queryKeys";
import { fetchProduct, productQueryId } from "../hooks/useProduct";
import {
  fetchProductReviews,
  fetchReviewSummary,
  productReviewsKey,
  reviewSummaryKey
} from "../hooks/useReviews";
import { fetchQuestions, questionsKey } from "../hooks/useQuestions";
import {
  QUESTIONS_PER_PAGE,
  REVIEWS_ENABLED,
  REVIEWS_PER_PAGE
} from "../lib/reviews";
import { dehydrateForProps, seedAnonymousUser, withTimeout } from "../lib/ssr";

interface SlugPageProps {
  type: "product" | "unavailable";
  slug: string;
  /** The product query id (matches the dehydrated cache keys). */
  productSlug?: string;
  dehydratedState?: unknown;
  /** From pages/_app.tsx. */
  wholesale?: boolean;
}

/**
 * Prefetches the product and, when reviews are enabled, the retail review
 * summary, the first page of retail reviews and the first page of answered
 * questions into a dehydrated React Query cache, so the PDP, its stars, the
 * visible reviews, the Questions tab and the JSON-LD are in the HTML. Every
 * fetch is best-effort: a failure or timeout leaves that query out and the
 * browser fetches it as before. Never throws.
 */
async function prefetchProductPage(productSlug: string): Promise<unknown> {
  const queryClient = new QueryClient();

  // Without a seeded "auth-user" the AuthProvider never renders the PDP (see lib/ssr.ts).
  seedAnonymousUser(queryClient);

  const tasks: Array<Promise<unknown>> = [
    withTimeout((signal) => fetchProduct(productSlug, { signal }))
      .then((product) =>
        queryClient.setQueryData([QueryKeys.PRODUCT, productSlug], product)
      )
      .catch(() => undefined)
  ];

  if (REVIEWS_ENABLED) {
    tasks.push(
      withTimeout((signal) =>
        fetchReviewSummary(productSlug, "retail", { auth: "none", signal })
      )
        .then((summary) =>
          queryClient.setQueryData(
            reviewSummaryKey(productSlug, "retail"),
            summary
          )
        )
        .catch(() => undefined),
      withTimeout((signal) =>
        fetchProductReviews(
          productSlug,
          { scope: "retail", page: 1, per_page: REVIEWS_PER_PAGE },
          { auth: "none", signal }
        )
      )
        .then((firstPage) =>
          queryClient.setQueryData(
            productReviewsKey(productSlug, { scope: "retail" }),
            { pages: [firstPage], pageParams: [1] }
          )
        )
        .catch(() => undefined),
      // First page of answered questions, for the Questions tab (and its count).
      withTimeout((signal) =>
        fetchQuestions(productSlug, 1, {
          signal,
          perPage: QUESTIONS_PER_PAGE
        })
      )
        .then((firstPage) =>
          queryClient.setQueryData(questionsKey(productSlug), {
            pages: [firstPage],
            pageParams: [1]
          })
        )
        .catch(() => undefined)
    );
  }

  await Promise.all(tasks);
  return dehydrateForProps(queryClient);
}

// Server-rendered per request, so nothing here is cached: a product published
// or hidden in the admin is right on the next request. Once the slug is
// confirmed as a visible product, the page data is prefetched (best-effort)
// so the PDP renders on the server; the client hook still refetches, and
// renders not-found itself if the product is hidden in the meantime.
export const getServerSideProps: GetServerSideProps<SlugPageProps> = async ({
  params,
  res
}) => {
  const slug = params?.slug as string;
  const resolved = await resolveSlug(slug || "", {
    baseUrl:
      process.env.SPREE_API_URL ||
      process.env.NEXT_PUBLIC_SPREE_API_URL ||
      "http://localhost:8080"
  });

  switch (resolved.kind) {
    case "product": {
      const productSlug = productQueryId(slug);
      return {
        props: {
          type: "product",
          slug,
          productSlug,
          dehydratedState: await prefetchProductPage(productSlug)
        }
      };
    }
    case "unavailable":
      // The API failed, so this may well exist. A 503 tells crawlers and caches
      // to come back, where a 404 could get a real page dropped.
      res.statusCode = 503;
      res.setHeader("Retry-After", "30");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Robots-Tag", "noindex");
      return { props: { type: "unavailable", slug } };
    default:
      res.setHeader("X-Robots-Tag", "noindex");
      return { notFound: true };
  }
};

export default function SlugPage({
  type,
  productSlug,
  wholesale
}: SlugPageProps) {
  if (type === "unavailable") {
    return (
      <Layout>
        <ServiceUnavailable />
      </Layout>
    );
  }

  return <ProductDetails productSlug={productSlug} wholesale={wholesale} />;
}
