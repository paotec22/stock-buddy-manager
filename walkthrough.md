# Security Summary

**Reviewed Files**: 50+ (React SPA, Express server, 3 Supabase Edge Functions, 32 SQL migrations, deployment configs, `package.json` / lockfile)
**Issues Resolved**: 10 (plus 3 follow-up items requiring manual action in Supabase / architecture)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Anonymous Full Access on Accessories Table | `supabase/migrations/20260906000000_create_accessories_table.sql` | 36 | A policy granted unauthenticated anonymous visitors full read, insert, update, and delete access on `public.accessories`. | Critical | Needs Follow-Up | Created idempotent hardening migration `supabase/migrations/20261218100000_security_audit_hardening.sql` removing anonymous access and restricting writes/deletes to authorized staff roles. Run it in the Supabase Dashboard SQL Editor to apply live. |
| Unsafe Image Uploads & Path Traversal | `src/lib/inventoryImages.ts` | 15, 67, 275 | Image uploads accepted un-sanitized SVG files (which can embed scripts), fell back to raw uploaded file extensions, and interpolated `itemId` directly into storage paths. | High | Fixed | Restricted uploads and re-optimization strictly to safe raster formats (`JPEG`, `PNG`, `WebP`, `GIF`, `AVIF`), blocked SVGs, derived extensions from verified MIME types, and sanitized `itemId` path segments. |
| Non-Atomic Backup Import & Wildcard CORS | `supabase/functions/database-operations/index.ts` | 4, 137 | Authenticated backup/restore Edge Function used wildcard CORS (`*`), accepted unvalidated column names, did not check delete errors, and wiped live tables before confirming inserts succeeded. | High | Fixed | Replaced wildcard CORS with an origin allowlist (`ALLOWED_ORIGINS` supported for custom domains), stripped disallowed/prototype-pollution keys, filtered rows to allowed columns, checked delete errors, and snapshotted existing rows for rollback on insert failure. Redeploy Edge Function in Supabase to apply live. |
| Overly Broad Storage & Customer Delete Policies | `supabase/migrations/20261218100000_security_audit_hardening.sql` | 38, 67 | Earlier migrations let any authenticated user delete customers, upload/delete any file in `inventory-images`, and missed `'super_admin'` in `prevent_role_escalation()`. | High | Needs Follow-Up | Included idempotent policy updates restricting customer deletion to admins/super-admins, storage writes to authorized staff roles, and updating `prevent_role_escalation()` and inventory functions to recognize `'super_admin'`. Run the migration in Supabase SQL Editor. |
| Print Template Escaping & CSP | `src/utils/invoicePrint.ts` | 173, 463, 535 | `discountPercent` was interpolated into standalone print HTML without escaping, the print popup lacked a strict Content Security Policy, and `printWindow.opener` was not cleared. | Medium | Fixed | Added a strict `<meta http-equiv="Content-Security-Policy">` blocking scripts inside generated invoice HTML, validated and escaped `discountPercent`, and cleared `printWindow.opener`. |
| Edge Function CORS & Error Leakage | `supabase/functions/chat-agent/index.ts`, `supabase/functions/public-catalogue/index.ts` | 4, 18, 71 | `chat-agent` used wildcard CORS (`*`) on an authenticated endpoint. `public-catalogue` accepted any HTTP method, did not cap `ids` list length, and returned raw internal error messages in HTTP 500 responses. | Medium | Fixed | Restricted `chat-agent` CORS to an origin allowlist (`ALLOWED_ORIGINS` supported). Restricted `public-catalogue` to `GET`/`OPTIONS`, capped `ids` at 200 integers, and returned a generic 500 error message. Redeploy both Edge Functions in Supabase to apply live. |
| Express AI Output Shape & Quantity Bounds | `server.ts` | 140, 224 | `POST /api/marketing/generate-posts` passed raw parsed JSON from the AI model directly back to the client without checking its shape or allowed platform keys, and did not cap `quantity` string length. | Medium | Fixed | Validated that parsed AI JSON is a plain object mapping only requested allowed platforms to bounded strings, falling back to the template generator otherwise; capped `quantity` string length. |
| Unsanitized Dynamic CSS Injection | `src/components/ui/chart.tsx` | 71 | `ChartStyle` interpolated `id`, `key`, and `color` directly into `<style>` without validation. | Medium | Fixed | Added strict allowlist regex checks on chart `id`, variable keys, and color values before emitting CSS rules. |
| Oversized File Uploads & Weak Password Minimum | `src/components/settings/DatabaseManagementSection.tsx`, `src/components/inventory/BulkUploadModal.tsx`, `src/components/settings/UserManagementSection.tsx`, `src/components/settings/ProfileSettingsSection.tsx` | 72, 81, 21, 89 | JSON backup imports and CSV uploads had no client-side size limit before reading into memory, and user account creation/password updates allowed 6-character passwords. | Low | Fixed | Added 10 MB cap on JSON backup imports, 5 MB cap on CSV imports, and raised minimum password validation to 8 characters. |
| Deployment HSTS Header | `vercel.json`, `netlify.toml` | 11, 15 | Deployment headers lacked `Strict-Transport-Security` (HSTS) and Netlify still emitted deprecated `X-XSS-Protection`. | Low | Fixed | Added `Strict-Transport-Security: max-age=31536000; includeSubDomains` to both deployment configs and removed deprecated `X-XSS-Protection`. |
| LocalStorage Financial Data Storage | `src/utils/secureStorage.ts`, `src/pages/Reconciliation.tsx`, `src/pages/Purchases.tsx` | 13 | Bank accounts and purchase records stored in browser `localStorage` use Base64 reversal (obfuscation, not encryption). | High | Needs Follow-Up | Keep sensitive financial accounts and transactions in RLS-protected Supabase tables instead of browser `localStorage` so they cannot be read from a shared workstation or script on the origin. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Dependency Audit | `package.json`, `package-lock.json` | `npm audit` reports **0 vulnerabilities** across 781 packages. |
| API Keys & Secrets | `server.ts`, `.env.example` | `GEMINI_API_KEY` and Supabase `SUPABASE_SERVICE_ROLE_KEY` remain strictly server-side environment variables. Only the public publishable `anon` key is present in client code. |
| Authentication & Route Guards | `src/components/AuthProvider.tsx`, `src/components/RoleProtectedRoute.tsx`, `src/utils/roles.ts` | Super Admin checks use strict exact email equality (`paotec22@gmail.com`). Restricted routes, keyboard shortcuts, and mobile links enforce role checks. |
| CSV Formula Injection Protection | `src/utils/csvExport.ts` | All CSV exporters quote-escape cells and prefix leading formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`. |
| External Link Safety | `src/pages/Catalogue.tsx`, `src/pages/PublicCatalogue.tsx`, `src/pages/Customers.tsx`, `src/pages/MarketingAgent.tsx` | All external `_blank` links and `window.open` calls include `noopener,noreferrer`. WhatsApp links strip non-digit phone characters and URL-encode message text. |
| HTTP Security Headers | `server.ts`, `vercel.json`, `netlify.toml` | Responses set `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (production configs), and framing protections. |

---

## PoC Verification

### 1. Unsafe SVG Upload & Storage Path Traversal

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted File Upload & Storage Path Traversal |
| Impact | High |
| Affected File | `src/lib/inventoryImages.ts:5-103, 274-292` |
| Test Scenario | Uploading a file with `type: "image/svg+xml"` containing inline `<script>` tags, or calling `uploadInventoryImage(file, "../../other-item")`. |

#### How It Was Fixed
Added an explicit `ALLOWED_IMAGE_TYPES` map permitting only safe raster formats (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/avif`), derived the stored file extension solely from that verified map (never `file.name`), and sanitized `itemId` with `sanitizeStorageSegment()` stripping all characters except `[a-zA-Z0-9_-]`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | SVG file enters `uploadInventoryImage()` at `src/lib/inventoryImages.ts:84` | `ALLOWED_IMAGE_TYPES["image/svg+xml"]` is `undefined` |
| 2 | Guard throws error immediately | Upload rejected before compression or storage call |
| 3 | `itemId = "../../other-item"` passed to `sanitizeStorageSegment()` at line 13 | Stripped to `other-item`; no path separator or `..` remains |
| 4 | Final storage path built as `other-item/<timestamp>.<verifiedExt>` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Neither executable SVG files nor path traversal segments can be uploaded through inventory image helpers.

---

### 2. Non-Atomic Backup Restore & Malicious Column Injection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Destructive Import Without Validation or Rollback & Wildcard CORS |
| Impact | High |
| Affected File | `supabase/functions/database-operations/index.ts:4-305` |
| Test Scenario | Authenticated Super Admin importing JSON containing `{"inventory":[{"__proto__":{"polluted":true},"Item Description":"Test"}]}` or rows violating a database constraint; or a request from an untrusted `Origin: https://evil.example`. |

#### How It Was Fixed
Added origin allowlist checking (`isAllowedOrigin`), per-table column allowlists (`ALLOWED_INVENTORY_COLS`, `ALLOWED_SALES_COLS`, `ALLOWED_EXPENSES_COLS`), explicit rejection of `__proto__`/`constructor`/`prototype`, delete error verification, and pre-import row snapshots used to roll back on insert failure.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request from `https://evil.example` arrives at `serve()` line 139 | `isAllowedOrigin(origin)` returns `false` -> HTTP `403 Origin not permitted` |
| 2 | Backup row with `__proto__` enters `sanitizeRows()` line 117 | Matches `FORBIDDEN_KEYS.has(key)` -> HTTP `400` before any database writes |
| 3 | Valid-column row failing a DB constraint triggers insert error at line 273 | Delete/restore rollback restores `prevInventory`, `prevSales`, and `prevExpenses` snapshots and returns HTTP `500` |

#### Conclusion
**Fix Verified** - Untrusted browser origins and malformed backup keys are blocked before touching the database, and failed imports roll back instead of leaving empty tables.

---

### 3. Invoice Print HTML Escaping & Script Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unescaped Template Interpolation & Missing Print CSP |
| Impact | Medium |
| Affected File | `src/utils/invoicePrint.ts:173, 464, 535` |
| Test Scenario | Passing an untyped string like `"10<img src=x onerror=alert(1)>"` as `discountPercent` to `generateInvoicePrintHtml()`. |

#### How It Was Fixed
Added a restrictive `<meta http-equiv="Content-Security-Policy">` blocking script execution in standalone print HTML, validated `discountPercent` with `Number.isFinite()` and wrapped formatted output in `escapeHtml()`, and cleared `printWindow.opener = null`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untyped `discountPercent` string reaches line 464 | `Number.isFinite(Number(discountPercent))` returns `false` -> omitted completely |
| 2 | Numeric `discountPercent` formatted and wrapped in `escapeHtml()` | Safe escaped text only |
| 3 | Even if unexpected HTML appeared in the popup, CSP `default-src 'none'` blocks script execution | **Handled Safely** |

#### Conclusion
**Fix Verified** - Invoice print popups cannot execute injected scripts or access the opener window.

---

### 4. Dynamic Chart Style Injection

#### Summary
| Field | Value |
|---|---|
| Issue Type | CSS / Style Tag Injection |
| Impact | Medium |
| Affected File | `src/components/ui/chart.tsx:68-107` |
| Test Scenario | Passing a chart config key or color containing `}</style><script>alert(1)</script>`. |

#### How It Was Fixed
Added `SAFE_CSS_ID_RE` (`/^[a-zA-Z0-9_-]+$/`) and `SAFE_CSS_COLOR_RE` (`/^[a-zA-Z0-9#(),.%\s/-]+$/`) checks inside `ChartStyle`, dropping any invalid identifiers or color values before assembling `<style>`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malicious key/color enters `ChartStyle` at line 71 | Fails `SAFE_CSS_ID_RE.test(key)` or `SAFE_CSS_COLOR_RE.test(color)` |
| 2 | Entry returns `null` and is filtered out | Rule omitted; returns `null` if no safe rules remain (**Handled Safely**) |

#### Conclusion
**Fix Verified** - Chart theme style tags only emit strictly allowlisted CSS identifiers and color values.
