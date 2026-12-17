# SchoolFlow – School Management SaaS frontend

React + Vite starter for a multi-tenant school management SaaS application.

## Requirements
- Node.js 20.19+ or 22.12+ recommended
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Demo login
This is a frontend-only prototype. The login currently accepts any non-empty email and password.

- Super Admin: `/super-admin/login`
- School Admin: `/school/login`

Demo credentials are prefilled for convenience:
- Super Admin: `owner@schoolflow.app` / `password123`
- School Admin: `admin@greenvalley.edu` / `password123`

## Included
- Separate Super Admin and School Admin login pages
- Role-aware protected routes (demo client-side only)
- Responsive sidebar and top navigation
- Super Admin dashboard with sample KPI cards, revenue chart, subscription distribution, recent schools and activity
- School listing with a working Add School modal and local in-memory state
- Subscription list, pricing plan cards and module access toggles
- Placeholder routes for future modules

## Important production notes
This project does **not** include a real authentication API or database. The current login uses browser localStorage and is only for UI demonstration. Do not deploy it as a secure application.

Before production:
1. Build Node.js/Express authentication with hashed passwords, secure HttpOnly cookies or carefully configured tokens, session expiry and password reset.
2. Enforce authorization and tenant isolation on every backend endpoint. Never trust a `schoolId` supplied by the browser.
3. Add `tenantId` and, where relevant, `branchId` to school-owned records. Resolve tenant identity from the authenticated server-side session.
4. Implement server-side subscription and module entitlement checks. Hiding a React menu is not access control.
5. Add audit logs, backups, validation, rate limits, CSRF protections (if cookie auth), and payment-provider webhook verification.
6. Replace sample dashboard values with API responses.

## Architecture note
Suggested tenancy model: one shared MongoDB database with tenant-scoped collections/documents using `schoolId` (tenant ID), plus `branchId` for branch-level records. Add compound indexes such as `{ schoolId: 1, branchId: 1, createdAt: -1 }` where appropriate. Super Admin platform collections (plans, schools, subscriptions, internal users) should be separated logically from school operational data..
