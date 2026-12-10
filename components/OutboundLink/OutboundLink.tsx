import React from "react";
import { ExternalLink } from "lucide-react";
import { cn } from "@lib/utils";
import { Outbound } from "@lib/outbound";

/** The button that replaces Add to Cart on a product another store sells. */
export const OutboundLink: React.FC<{
  outbound: Outbound;
  productName: string;
  className?: string;
}> = ({ outbound, productName, className }) => (
  // noopener without noreferrer: affiliate programs may check the referring site.
  // eslint-disable-next-line react/jsx-no-target-blank
  <a
    href={outbound.href}
    target="_blank"
    rel="sponsored nofollow noopener"
    className={cn(
      "flex items-center justify-center gap-2 no-underline",
      className
    )}
  >
    View at {outbound.merchant}
    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
    <span className="sr-only">: {productName} (opens in a new tab)</span>
  </a>
);

export const OutboundDisclosure: React.FC<{ className?: string }> = ({
  className
}) => (
  <p className={cn("font-body text-xs text-muted-foreground", className)}>
    Affiliate link: we may earn a commission if you buy.
  </p>
);
