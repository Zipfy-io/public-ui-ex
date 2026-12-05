"use client";

/**
 * Port of upstream `components/layouts/breadcrumb.tsx#TruncatedBreadcrumbLink`
 * (pin `ed19717`) — a breadcrumb link that only shows the tooltip when the
 * label actually overflows (scrollWidth probe on mount + label change).
 */

import Link from "next/link";

import { useEffect, useRef, useState } from "react";

import { BadgeTooltip } from "@/components/ui/tooltip";
import { BreadcrumbLink } from "@/components/ui/breadcrumb";

export const TruncatedBreadcrumbLink = ({
  href,
  text,
}: {
  href: string;
  text: string | undefined;
}) => {
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
  const breadcrumbRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (
      breadcrumbRef.current &&
      breadcrumbRef.current.scrollWidth > breadcrumbRef.current.clientWidth
    ) {
      setIsTooltipVisible(true);
    } else {
      setIsTooltipVisible(false);
    }
  }, [text]);

  const link = (
    <BreadcrumbLink asChild>
      <Link ref={breadcrumbRef} href={href} className="max-w-32 truncate md:max-w-60">
        {text || "Loading..."}
      </Link>
    </BreadcrumbLink>
  );

  if (isTooltipVisible) {
    return <BadgeTooltip content={text || ""}>{link}</BadgeTooltip>;
  }
  return link;
};
