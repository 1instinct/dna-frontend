export interface PostListProps {
  /** How many posts to show at first; "Show more" adds as many again. */
  limit?: number;
  /** Only posts with this tag. */
  tag?: string;
  className?: string;
}
