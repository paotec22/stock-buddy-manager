import { PUIDO_INVOICE_LOGO_DATA_URI } from "@/assets/puidoInvoiceLogo";
import { DEFAULT_ORGANIZATION } from "@/config/organization";

/** Official commercial invoice & organization logo constants. */
export const INVOICE_LOGO_PATH = DEFAULT_ORGANIZATION.logo.invoicePath;
export const INVOICE_LOGO_DARK_PATH = DEFAULT_ORGANIZATION.logo.invoiceDarkPath;
export const INVOICE_LOGO_DATA_URI = PUIDO_INVOICE_LOGO_DATA_URI;
export const INVOICE_LOGO_DARK_DATA_URI = PUIDO_INVOICE_LOGO_DATA_URI;

// Default application mark
export const COMPANY_LOGO_PATH = "/si-manager-icon.svg";
export const COMPANY_LOGO_DARK_PATH = "/si-manager-icon-light.svg";

// Embedded fallback reference
export const COMPANY_LOGO_DATA_URI = PUIDO_INVOICE_LOGO_DATA_URI;
