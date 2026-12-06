import React from "react";
import { SIManagerLogo, SIManagerMark } from "./BrandMark";

export interface CompanyLogoProps {
  /**
   * Theme variant:
   * - "auto" (default): automatically matches system/app theme.
   * - "light": forces primary logo for light/paper surfaces.
   * - "dark": forces reversed logo for dark surfaces.
   * - "invoice": formats logo lockup for commercial invoices and reports.
   */
  variant?: "auto" | "light" | "dark" | "invoice";
  /** Set to true on invoice/report headers to show the full wordmark lockup. */
  isInvoice?: boolean;
  /** Compact mark-only mode when space is constrained. */
  compact?: boolean;
  showSubtitle?: boolean;
  className?: string;
  alt?: string;
}

/**
 * Displays the official SI Manager brand mark and wordmark across headers,
 * reports, catalogues, and invoices per SI Manager Brand Design v1.0.
 */
export function CompanyLogo({
  variant = "auto",
  isInvoice = false,
  compact = false,
  showSubtitle,
  className,
}: CompanyLogoProps) {
  const markVariant =
    variant === "dark" ? "reversed" : variant === "light" ? "primary" : "auto";

  if (compact) {
    return <SIManagerMark size={32} variant={markVariant} className={className} />;
  }

  return (
    <SIManagerLogo
      variant={markVariant}
      size={isInvoice ? "md" : "sm"}
      showSubtitle={showSubtitle ?? isInvoice}
      className={className}
    />
  );
}

export default CompanyLogo;
