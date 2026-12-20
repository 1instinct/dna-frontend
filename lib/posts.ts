// Block-based posts from dna-admin (GET /api/v1/posts and /api/v1/posts/:slug).
//
// The block document is dna-admin's Posts::Blocks contract: { version: 1, blocks: [{ id, type,
// data }] }. The server normalises it and cuts inline HTML down to a few safe tags before saving,
// so text fields are rendered as HTML. Links, images and embeds are checked again here (safeHref,
// embedAllowed) because a fork may point the storefront at an older or different backend.

export interface InlineHtml {
  __html: string;
}

export type PostBlock =
  | { id: string; type: "paragraph"; data: { text: string } }
  | { id: string; type: "heading"; data: { text: string; level: 2 | 3 | 4 } }
  | {
      id: string;
      type: "list";
      data: { style: "ordered" | "unordered"; items: string[] };
    }
  | { id: string; type: "quote"; data: { text: string; caption: string } }
  | { id: string; type: "image"; data: PostImage & { width: ImageWidth } }
  | {
      id: string;
      type: "gallery";
      data: { images: PostImage[]; columns: 2 | 3 | 4 };
    }
  | {
      id: string;
      type: "embed";
      data: {
        service: string;
        source: string;
        embed: string;
        width: number | null;
        height: number | null;
        caption: string;
      };
    }
  | { id: string; type: "code"; data: { code: string; language: string } }
  | { id: string; type: "divider"; data: Record<string, never> }
  | {
      id: string;
      type: "callout";
      data: {
        title: string;
        message: string;
        tone: "info" | "success" | "warning" | "danger";
      };
    }
  | {
      id: string;
      type: "table";
      data: { with_headings: boolean; content: string[][] };
    }
  | {
      id: string;
      type: "button";
      data: { text: string; url: string; style: "primary" | "secondary" };
    }
  | { id: string; type: "product"; data: { slug: string } };

export type ImageWidth = "normal" | "wide" | "full";

export interface PostImage {
  url: string;
  asset_id: number | null;
  alt: string;
  caption?: string;
}

export interface PostDocument {
  version: number;
  blocks: PostBlock[];
}

export interface PostAuthor {
  id: number;
  name: string | null;
  handle: string | null;
}

export interface PostFeaturedImage {
  id: number;
  alt: string;
  url: string;
  large_url: string | null;
  widescreen_url: string | null;
}

export interface PostSummary {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  published_at: string | null;
  updated_at: string | null;
  tags: string[];
  author: PostAuthor | null;
  featured_image: PostFeaturedImage | null;
  reading_minutes: number;
  word_count: number;
}

export interface Post extends PostSummary {
  content: PostDocument;
  meta_title: string;
  meta_description: string | null;
  preview: boolean;
}

export interface PostsPage {
  data: PostSummary[];
  meta: {
    page: number;
    per_page: number;
    total_count: number;
    total_pages: number;
    tags: string[];
  };
}

export interface PostsQuery {
  page?: number;
  perPage?: number;
  tag?: string;
  search?: string;
}

// Hosts an embed iframe may load; dna-admin's Posts::Blocks::EMBED_HOSTS holds the same list.
export const EMBED_HOSTS = [
  "www.youtube.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
  "w.soundcloud.com",
  "open.spotify.com",
  "codepen.io",
  "www.google.com",
  "maps.google.com"
];

export const postsApiBase = (): string =>
  process.env.SPREE_API_URL ||
  process.env.NEXT_PUBLIC_SPREE_API_URL ||
  "http://localhost:8080";

// The storefront path posts live under.
export const POSTS_PATH = "/blog";

export const postPath = (slug: string): string =>
  `${POSTS_PATH}/${encodeURIComponent(slug)}`;

export class PostNotFoundError extends Error {
  constructor() {
    super("Post not found");
    this.name = "PostNotFoundError";
  }
}

type Fetcher = (url: string) => Promise<Response>;

const defaultFetch: Fetcher = (url) =>
  fetch(url, { headers: { Accept: "application/json" } });

export const postsUrl = (base: string, query: PostsQuery = {}): string => {
  const params = new URLSearchParams();
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.perPage) params.set("per_page", String(query.perPage));
  if (query.tag) params.set("tag", query.tag);
  if (query.search) params.set("search", query.search);
  const qs = params.toString();
  return `${base}/api/v1/posts${qs ? `?${qs}` : ""}`;
};

export const fetchPosts = async (
  query: PostsQuery = {},
  { base = postsApiBase(), fetcher = defaultFetch } = {}
): Promise<PostsPage> => {
  const response = await fetcher(postsUrl(base, query));
  if (!response.ok)
    throw new Error(`Posts failed to load (${response.status})`);
  const body = (await response.json()) as PostsPage;
  return {
    data: Array.isArray(body.data) ? body.data : [],
    meta: body.meta || {
      page: 1,
      per_page: 0,
      total_count: 0,
      total_pages: 0,
      tags: []
    }
  };
};

export const fetchPost = async (
  slug: string,
  {
    preview,
    base = postsApiBase(),
    fetcher = defaultFetch
  }: { preview?: string; base?: string; fetcher?: Fetcher } = {}
): Promise<Post> => {
  const qs = preview ? `?preview=${encodeURIComponent(preview)}` : "";
  const response = await fetcher(
    `${base}/api/v1/posts/${encodeURIComponent(slug || "preview")}${qs}`
  );
  if (response.status === 404) throw new PostNotFoundError();
  if (!response.ok) throw new Error(`Post failed to load (${response.status})`);
  const body = (await response.json()) as { data: Post };
  const post = body.data;
  return {
    ...post,
    content: {
      version: post.content?.version || 1,
      blocks: Array.isArray(post.content?.blocks) ? post.content.blocks : []
    }
  };
};

// Absolute http(s), mailto, a site path or an anchor; anything else is dropped.
export const safeHref = (url: string | null | undefined): string | null => {
  const value = (url || "").trim();
  if (/^https?:\/\/\S+$/i.test(value)) return value;
  if (/^mailto:\S+$/i.test(value)) return value;
  if (/^\/(?!\/)\S*$/.test(value)) return value;
  if (/^#\S*$/.test(value)) return value;
  return null;
};

export const embedAllowed = (url: string | null | undefined): boolean => {
  try {
    const parsed = new URL(url || "");
    return (
      parsed.protocol === "https:" && EMBED_HOSTS.includes(parsed.hostname)
    );
  } catch {
    return false;
  }
};

// Server-sanitised inline HTML; links leaving the site open safely.
export const inline = (html: string | null | undefined): InlineHtml => ({
  __html: (html || "").replace(
    /<a href="(https?:\/\/[^"]*)">/gi,
    '<a href="$1" rel="noopener noreferrer" target="_blank">'
  )
});

export const plainText = (html: string | null | undefined): string =>
  (html || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

export const formatPostDate = (
  iso: string | null | undefined,
  locale = process.env.NEXT_PUBLIC_SITE_LANG || "en"
): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC"
  });
};

// Heading ids for in-page links, unique within the post.
export const headingIds = (blocks: PostBlock[]): Record<string, string> => {
  const seen: Record<string, number> = {};
  const ids: Record<string, string> = {};
  blocks.forEach((block) => {
    if (block.type !== "heading") return;
    const base =
      plainText(block.data.text)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "section";
    seen[base] = (seen[base] || 0) + 1;
    ids[block.id] = seen[base] > 1 ? `${base}-${seen[base]}` : base;
  });
  return ids;
};
