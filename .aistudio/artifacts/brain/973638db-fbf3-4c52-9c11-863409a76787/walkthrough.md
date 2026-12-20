# Security Summary

During the implementation audit of **AMANHARINI Workforce OS v1.0**, we reviewed the Express backend, file-backed development store, integration adapters, and React UI against the four governing documents.

### Issues Found & Fixed
1. **Owner Privilege Escalation Prevented**: Previously, any administrator with `user:manage` could create a new `OWNER` account via `POST /api/v1/users`. The server now rejects non-owner attempts to assign `OWNER` (`403 OWNER_ROLE_REQUIRED`), and the UI filters out the `OWNER` option for non-owners.
2. **User Lifecycle & Session Revocation**: Added `PATCH /api/v1/users/:id/status` (wired into the Users & Roles table) with guards blocking self-deactivation (`409 SELF_DISABLE_BLOCKED`) and protecting `OWNER` accounts from non-owners. Disabling a user immediately revokes active sessions and records `USER_STATUS_CHANGED`.
3. **Internal Webhook Protection & Contract Parity**: Added shared webhook-secret middleware (`requireWebhookSecret`) and implemented the previously missing internal endpoints referenced by the `wf-02-creative-development.json` workflow blueprint (`GET /api/v1/internal/jobs/:id` and `POST /api/v1/internal/hermes/execute`), while updating `POST /api/v1/webhooks/n8n/callback` to finalize matching `RUNNING` workflow runs.
4. **Approval Integrity & Deduplication**: `POST /api/v1/approvals/:id/decision` now enforces `expectedVersion` (`409 VERSION_MISMATCH`) and `expectedHash` (`409 HASH_MISMATCH`) and verifies live version/hash integrity for `AGENT_CONFIG` and `KNOWLEDGE` targets in addition to `CONTENT`. `POST /api/v1/contents/:id/submit-approval` blocks duplicate active `PENDING` requests (`409 DUPLICATE_PENDING_APPROVAL`).
5. **Bounded Job Retries & Audit Coverage**: `POST /api/v1/jobs/:id/retry` enforces `MAX_JOB_ATTEMPTS = 3` (`409 RETRY_LIMIT_EXCEEDED`). Added audit events for failed password/passcode logins, passcode sign-in, and logout.
6. **Prompt & Log Hygiene**: Moved untrusted `knowledgeContext` out of the `system` prompt into structured JSON user data (`reference_documents`) in `hermesAdapter.executeLive()`. Updated `redactSensitiveFields()` to recursively sanitize nested arrays as well as objects. Expanded `sha256()` digests from 16 hex characters to full 64-character SHA-256 digests.
7. **Structured Error Handling**: Added global Express JSON error-handling middleware returning consistent JSON (`400 INVALID_JSON` on malformed payloads, `500 INTERNAL_ERROR` otherwise).
8. **UI Controls Wired**: Connected `WorkforceStudio` editable KB/tool permissions, `KnowledgeCenter` new-document creation modal, `WorkflowMonitor` job cancellation button, `CommandCenter` operational notifications, `ApprovalCenter` jump-to-content navigation, and `CreativeWorkspace` caption comparison + search/reset controls. Truncated 64-character hash displays to 12 characters with full hash tooltips.

### Remaining Security / Operational Gaps
- External integrations (**PostgreSQL**, **Hermes**, **n8n**, **S3**) are unconfigured in this runtime and operate in isolated `SIMULATED_DEV` mode.
- No rate limiting on authentication or API routes.
- Conversations returned by `GET /api/v1/conversations` are not yet scoped per user owner.
- In-memory session tokens and file-backed JSON storage are single-process only and require PostgreSQL + persistent session/OIDC setup for multi-instance production.

## PoC Verification

- **Build & Static Type Check**: `compile_applet` (Vite build) succeeded and `lint_applet` (`tsc --noEmit`) passed with zero errors.
- **Dependency Audit**: `bun audit` reported `No vulnerabilities found (checked 259 packages)`.
- **Static Sink Scan**: Scanned `src/`, `server/`, and `server.ts` for raw HTML injection (`dangerouslySetInnerHTML`, `innerHTML`), `eval(`, and browser storage token usage (`localStorage`, `sessionStorage`); none were present.
- **Live Server Smoke Checks** (after restarting dev server on port 3000):
  - `GET /api/v1/health` → `200 OK`
  - `GET /api/v1/internal/jobs/test` (missing webhook secret) → `401` with `INVALID_WEBHOOK_SECRET`
  - `POST /api/v1/auth/login` (malformed JSON body) → `400` with `INVALID_JSON`

### Assumptions vs Verified Behavior
- Verified: code compiles cleanly, TypeScript passes, dev server serves HTTP responses, unauthenticated internal webhook access is blocked, malformed JSON returns structured JSON errors, and UI controls are wired to matching backend routes.
- Not verified against live external services: PostgreSQL/Prisma migrations, live Hermes Agent `/v1/chat/completions`, live n8n workflow execution/callbacks, and S3-compatible object uploads (all require runtime credentials/infrastructure).
