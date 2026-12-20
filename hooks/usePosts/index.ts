import { useQuery } from "react-query";
import { QueryKeys } from "../queryKeys";
import {
  Post,
  PostNotFoundError,
  PostsPage,
  PostsQuery,
  fetchPost,
  fetchPosts
} from "../../lib/posts";

// Live posts from dna-admin, newest first (lib/posts fetchPosts).
const usePosts = (query: PostsQuery = {}) =>
  useQuery<PostsPage, Error>(
    [QueryKeys.POSTS, query],
    () => fetchPosts(query),
    {
      keepPreviousData: true,
      staleTime: 60000
    }
  );

// One post by slug, or by its private preview token (never cached).
const usePost = (slug: string, preview?: string) =>
  useQuery<Post, Error>(
    [QueryKeys.POST, slug, preview || null],
    () => fetchPost(slug, { preview }),
    {
      enabled: Boolean(slug || preview),
      staleTime: preview ? 0 : 60000,
      cacheTime: preview ? 0 : 300000,
      retry: (count, error) =>
        !(error instanceof PostNotFoundError) && count < 2
    }
  );

export { usePosts, usePost, fetchPosts, fetchPost };
