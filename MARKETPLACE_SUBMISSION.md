# AccessOps for monday.com — Marketplace Submission Kit

Copy-paste these exact fields into **Developer Center → Manage → Listing page**, **Pricing & plans**, and **Distribute → Submit to marketplace**.

## 1. App Listing Page

- **App Name:** `AccessOps`
- **Tagline (Short Description):**
  `Audit board permissions, external guests, and column change logs with safe bulk offboarding.`
- **Category:** `Admin & Security` / `Governance & Compliance` / `Operations`
- **Full Description:**
  Know who has access to every board—without upgrading to Enterprise.

  AccessOps gives monday.com Standard and Pro administrators a clean, native workspace governance view built with monday.com's Vibe Design System and hosted 100% on `monday code`.

  What you get in one view:
  - **Access Matrix & SOC 2 CSV Export:** Instantly audit every active user, external guest, and disabled account across all workspaces and boards. Filter by role, board visibility (public, private, shareable), or workspace, and export formula-safe CSV reports in one click.
  - **Safe Bulk Offboard:** Offboard departed employees or contractors across multiple boards in one audited pass. Board Owners are automatically protected from accidental removal, Account Admins trigger an explicit warning, and execution requires a dry-run preview plus typing `REVOKE`—producing a downloadable revocation audit log.
  - **Column Change Audit:** Inspect board activity logs as structured `Previous → New` diffs (with one-click filtering for column edits vs. all board events) and export audit-ready change logs.

  Security by design: Zero external servers, zero external databases, zero third-party tracking cookies. All queries run directly inside your monday.com session over `monday-sdk-js` Seamless Authentication.

## 2. Compliance Page Paths (enable GitHub Pages on `main` / `/docs`)

Once GitHub Pages is enabled on your repo, append these paths to your published GitHub Pages base URL:
- **App Website / Documentation:** `/index.html`
- **Privacy Policy:** `/privacy.html`
- **Terms of Service:** `/terms.html`
- **Support Page:** `/support.html`
- **Support Email:** `support@cadanceops.com` *(2-business-day SLA)*

## 3. Recommended Pricing & Plans (Native monday.com Monetization)

- **Free Trial:** `14 days` (full access to all 3 tabs and CSV exports; read-only Access Matrix after trial ends).
- **Suggested Seat-Based Tiers:**
  - **Starter (up to 15 seats):** `$19/month` (`$15/month` billed annually)
  - **Growth (up to 50 seats):** `$39/month` (`$31/month` billed annually)
  - **Scale (51+ seats):** `$79/month` (`$63/month` billed annually)
- *(0% monday.com revenue share on your first $200,000 lifetime accumulated revenue.)*

## 4. Privacy & Security Review Questionnaire Answers

- **Authentication method:** Seamless Authentication using `monday-sdk-js` for client-side Board Views. No OAuth redirect URLs, no stored access tokens, and no external OAuth flow.
- **Frontend hosting & framework:** Client-side React 18 + TypeScript + Vite 6 + `@vibe/core` v4 static bundle hosted directly on **monday code** CDN (`mapps code:push --client-side`).
- **Backend hosting:** None. AccessOps has no external backend server or external database.
- **How secrets & tokens are stored:** No API keys, OAuth tokens, or secrets are stored in the repository or on any external server.
- **User data / PII stored externally:** None. Users, workspaces, boards, and activity logs are read transiently in browser memory inside the user's monday.com session and cleared on refresh/close.
- **Data encryption at rest & in transit:** All traffic runs over HTTPS (TLS 1.2+ with HSTS) managed by `monday code`. No customer data is persisted at rest outside monday.com.
- **Input validation & injection protection:** All UI rendering uses React's automatic DOM escaping. All user-initiated CSV exports neutralize leading spreadsheet formula characters (`=`, `+`, `-`, `@`, `\t`, `\r`) to prevent CSV formula injection.
- **Cookies:** No third-party or tracking cookies are set by AccessOps.
- **Post-uninstall data deletion (10-day rule):** Because zero end-user data or metadata is stored outside monday.com, uninstalling AccessOps immediately revokes all data access with zero residual data to delete.
- **OAuth Scopes Justification:**
  - `boards:read` — Read board metadata, visibility, owners, subscribers, columns, and board activity logs.
  - `boards:write` — Execute `delete_subscribers_from_board` only when an admin explicitly confirms Safe Bulk Offboard by typing `REVOKE`.
  - `users:read` — Read user names, emails, `kind` (admin/member/guest/viewer), and `status` (active/inactive).
  - `workspaces:read` — Resolve workspace names for board grouping and filtering.
  - `account:read` — Read account context inside monday.com.
