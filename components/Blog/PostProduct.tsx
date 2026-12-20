import React from "react";
import { useProduct } from "@hooks/useProduct";
import { ProductCard } from "@components/ProductCard/ProductCard";
import { pickGridMedia } from "@lib/productMedia";

// The product block's card: the product from Spree, or nothing while it loads or when it is
// hidden or gone (a post shouldn't show a broken card for a product taken off sale).
export const PostProduct: React.FC<{ slug: string }> = ({ slug }) => {
  const { data } = useProduct(slug);
  const doc = data as unknown as { data?: any; included?: any[] } | undefined;
  const item = doc?.data;
  if (!item?.relationships?.default_variant?.data) return null;
  return (
    <div className="max-w-xs">
      <ProductCard item={item} media={pickGridMedia(item, doc?.included)} />
    </div>
  );
};
