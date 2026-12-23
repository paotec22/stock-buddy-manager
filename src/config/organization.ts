/**
 * Centralized Organization & Branch Configuration
 *
 * Single source of truth for company identity, operating branches, contact
 * details, bank transfer instructions, and branding defaults.
 *
 * Multi-org conversion path (see ROADMAP.md Part 3):
 * Swap direct reads of `DEFAULT_ORGANIZATION` for `useOrganization()` backed
 * by Supabase `organizations` + `org_branches` tables.
 */

export interface OrganizationBankDetails {
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export interface OrganizationBranch {
  code: string;
  name: string;
  label: string;
  address?: string;
  isDefault?: boolean;
}

export interface OrganizationConfig {
  id: string;
  slug: string;
  appName: string;
  name: string;
  legalName: string;
  tagline: string;
  country: string;
  city: string;
  address: string;
  phones: string[];
  primaryPhone: string;
  whatsappNumber: string;
  superAdminEmail: string;
  defaultCurrency: {
    code: string;
    symbol: string;
  };
  defaultInstallationFee: number;
  bankDetails: OrganizationBankDetails;
  branches: OrganizationBranch[];
  defaultBranch: string;
  storagePrefix: string;
  filePrefix: string;
  logo: {
    invoicePath: string;
    invoiceDarkPath: string;
  };
}

export const DEFAULT_ORGANIZATION: OrganizationConfig = {
  id: "default",
  slug: "puido",
  appName: "SI Manager",
  name: "Puido Smart Solutions",
  legalName: "Puido Smart Solutions Ltd.",
  tagline: "Smart Technology & Automation Systems",
  country: "Nigeria",
  city: "Lagos",
  address: "41, Olowu Street, Ikeja, Lagos",
  phones: ["07035339641", "08131927116"],
  primaryPhone: "08131927116",
  whatsappNumber: "2348131927116",
  superAdminEmail: "paotec22@gmail.com",
  defaultCurrency: {
    code: "NGN",
    symbol: "₦",
  },
  defaultInstallationFee: 15000,
  bankDetails: {
    bankName: "Globus Bank",
    accountNumber: "1000145362",
    accountName: "Puido Smart Solution Ltd.",
  },
  branches: [
    { code: "ikeja", name: "Ikeja", label: "Ikeja", isDefault: true },
    { code: "cement", name: "Cement", label: "Cement" },
    { code: "uyo", name: "Uyo", label: "Uyo" },
  ],
  defaultBranch: "Ikeja",
  storagePrefix: "puido",
  filePrefix: "Puido",
  logo: {
    invoicePath: "/puido-smart-solutions-invoice-logo.png",
    invoiceDarkPath: "/puido-smart-solutions-invoice-logo.png",
  },
};

/**
 * Formats a phone number into digits suitable for wa.me links.
 * Converts Nigerian local numbers beginning with "0" to "234...".
 */
export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  if (!digits) return "";
  return digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
}

/**
 * Builds a wa.me URL for a given phone number (defaults to the organization's
 * primary WhatsApp line) and pre-filled message text.
 */
export function formatWhatsAppUrl(
  message: string,
  phone: string = DEFAULT_ORGANIZATION.whatsappNumber
): string {
  const normalized = normalizeWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

/**
 * Returns a branch name list (e.g. ["Ikeja", "Cement", "Uyo"]).
 */
export function getOrganizationBranchNames(
  org: OrganizationConfig = DEFAULT_ORGANIZATION
): string[] {
  return org.branches.map((b) => b.name);
}

/**
 * Returns formatted comma-separated phone string for invoice footers.
 */
export function getFormattedPhones(
  org: OrganizationConfig = DEFAULT_ORGANIZATION
): string {
  return org.phones.join(", ");
}
