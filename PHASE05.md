# Phase 05 — Founder Business Command Center

## 05.0 audit

Baseline `64d3c53` (Next 16.5 / React 19 / Supabase CLI 3.5.0), isolated branch `codex/phase05-business`. Hosted project `sdpzblhoweupdcnopzrk` has 27 public tables, two real tasks, no projects, no Storage buckets and one active Phase 04 minute Cron job. No CRM, commercial documents, payments, expenses or business profiles exist. Existing data is preserved; production fixtures are forbidden.

| Existing feature          | Source / reusable files                                            | Phase 05 extension / boundary                                                                                      |
| ------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Auth and founder scope    | `supabase/access.ts`, Proxy, protected route group                 | Same login and trusted personal-workspace owner; finance RPCs remain owner-only                                    |
| Personal state            | `components/provider.tsx`, versioned Supabase snapshot             | Keep personal data load unchanged; business pages use paginated scoped reads, not a whole-finance download on Home |
| Projects/tasks/milestones | Existing `projects`, `tasks`, `project_milestones`, record editors | Add default `personal` classification and optional client/commercial links; reuse IDs, tasks and completion logic  |
| Approvals / idempotency   | Version checks, operation receipts, typed assistant proposals      | Business revision, transactional financial commands, immutable issued snapshots                                    |
| Reminders/workflows       | Phase 04 event/rule/run engine and private minute worker           | Extend same engine with business subjects; no external messaging, no separate cron service                         |
| Design / navigation       | Forest shell, slim rail, glass surfaces, mobile navigation         | Personal Home stays primary; compact workspace switcher and native business screens                                |
| Gemini / voice            | Existing bounded context, durable budgets, Google ASR / Will       | Local financial queries; compact optional AI context and draft-only proposals                                      |
| PDF / private files       | None                                                               | Trusted server PDF rendering, private Storage, object policy and content validation                                |

## Plan and architecture

Stages follow the supplied dependency order: foundation → CRM → clients → services → quotes → shared client projects → invoices/PDF → payments/allocations → expenses/reporting → workflows → AI → responsive integration → security/financial tests → existing Vercel rollout.

Business tables use the existing workspace UUID with resource-specific owner checks; this is a navigation area, not a second login or database. Future team access is not granted by project visibility. Business commands lock a single workspace business revision, check idempotency receipts and commit related records/audit entries together. Read APIs paginate entity lists and compute totals on the server. Existing personal projects remain `personal` until an explicit linking action.

Money uses PostgreSQL numeric and Decimal.js; API monetary values are decimal strings. Each record has one explicit currency. Reports group currencies separately; no fabricated FX consolidation or accrual revenue is offered. Invoices, received cash, advances, costs and pipeline stay separate. Issued quote/invoice snapshots include sender/client/item/terms data and survive later catalog/profile edits. AI cannot issue, confirm, refund, void or change payment instructions.

Recovery strategy: additive migrations only, pre-change schema/data baseline under ignored `artifacts`, operator rollback disables the business feature/worker while preserving records; no database reset or destructive down migration. Hosted migration application follows local PostgreSQL verification. Security and Storage checks are verified separately from financial arithmetic.

## Checkpoints

05.1 foundation and 05.2 CRM / 05.3 relationship / 05.4 catalog foundation: owner-only business tables, separate business revision/receipt boundary, paginated read API, context-specific workspace rail, lead/list/board/filter/profile/contact/interaction forms and service/profile management implemented. Local PostgreSQL verifies conversion retries, duplicate guards, contacts, real follow-up tasks, scoped history, stale revisions, owner/stranger/anonymous access. Decimal calculation tests verify line reconciliation, discount/tax order, USD/PKR/JPY/KWD precision and zero totals. Full Client 360 financial tabs will be verified after commercial/payment tables exist.

The official CLI schema dump requires Docker/Podman, unavailable on this Windows host. Instead a private logical pre-change baseline of all 27 public tables was exported to ignored artifacts/phase05-before-data.json (10,471 bytes); the complete versioned migration history reconstructs the application schema. This is not advertised as a full Auth/Storage/PITR backup. Recovery for this additive release is to disable business features and revert app code, retaining all records.

CRM board structure references [Arun's native drag/drop Kanban](https://21st.dev/r/arunjdass/kanban-board), adapted to the existing forest surfaces and real pipeline. No sample leads/prices are installed in production.

## References used for implementation

- [PDFKit text layout](https://pdfkit.org/docs/text.html) and [buffered page numbering](https://pdfkit.org/docs/getting_started.html).
- [Supabase private downloads](https://supabase.com/docs/guides/storage/serving/downloads) and [Storage access policies](https://supabase.com/docs/guides/storage/security/access-control).
- [SIX ISO 4217 maintenance](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html) for currency/minor-unit conventions.

## Verified stage checkpoints

| Stage | Files / migration                                        | Verification and result                                                                                                                                                    |
| ----- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 05.0  | This audit, private ignored baseline                     | Existing Auth, tasks, weather, voice, worker and hosting inspected; no reset                                                                                               |
| 05.1  | business foundation migration, business API/provider     | Separate locked business revision, idempotent receipts, owner-only writes, scoped paginated reads                                                                          |
| 05.2  | CRM forms/list/board, business-crm tests                 | List/board stage changes, interaction follow-up task, Lost reason, explicit conversion, duplicates and retries pass                                                        |
| 05.3  | Client 360 and read extensions                           | Contacts, eight tabs, currency-separated actual financial stats, project counts, next follow-up and paginated conversations                                                |
| 05.4  | Catalog/profile forms                                    | Genuine sender details, private logo selector, optional service prices and negotiated document-line overrides                                                              |
| 05.5  | commercial documents migration, money module and builder | SQL/Decimal parity, issue snapshots, revision history, manual decision evidence and preserved catalog/profile history                                                      |
| 05.6  | existing projects extended, client project screens       | Accepted quote creates one existing-system project; milestones/tasks stay shared; approved scope amendments create actual tasks                                            |
| 05.7  | PDFKit server route, local OFL fonts                     | A4 quote/invoice/draft and receipt fixtures rendered with Poppler; all 22 pages inspected, including long descriptions and accented names                                  |
| 05.8  | cash migration, payment UI                               | Partial allocations, unallocated advance, scope/issuer/currency checks, refunds, releases, reversal, credit and credit correction reconcile                                |
| 05.9  | expense/report/insight modules                           | Paid versus unpaid costs, net credits, verified collections, current aging, monthly graphs and currency-separated client/service/project measures                          |
| 05.10 | business automation migration                            | Same Phase 04 event/rule/run/action tables and minute job; duplicate prevention, bounded retries and recurring draft anchors pass                                          |
| 05.11 | business copilot, existing assistant/action API/cards    | Local financial questions, bounded Gemini facts, draft-only approval; live gemini-3.5-flash-lite business response verified without approving a mutation                   |
| 05.12 | native business CSS and existing shell                   | 1366×768, 768×1024 and 390×844 browser coverage; conversion, quote, shared delivery project, confirmed allocation, unsaved drafts, mobile width and original overview pass |
| 05.13 | business test suite and hosted rollback scripts          | 58 total tests pass; hosted invoice/payment/refund and Storage policy transactions pass and roll back; no synthetic commercial records retained                            |
| 05.14 | existing GitHub / Vercel project                         | Production Ready and live API/browser verification passed; release details below                                                                                           |

## Data model and API boundary

The eight business foundations are business_settings, financial_audit_events, business_profiles, clients, client_contacts, service_catalog, opportunities and crm_activities. Commercial documents share one typed table with commercial_items and project_change_requests. Payments have payment_allocations and immutable payment_refunds. business_expenses records cost and paid date separately. client_documents contains private immutable file metadata. business_recurring and business_recurring_runs extend the existing worker.

There are **45 public tables: 27 existing plus 18 new**. The existing projects table gains kind, client_id, quote_id, contract_currency and base_contract_value; existing project IDs and productivity behavior remain valid. Private business_receipts and document_sequences are not API-readable.

The ten additive Phase 05 migrations are:

- 20261207010000_phase05_business_foundation
- 20261207020000_phase05_commercial_documents
- 20261207030000_phase05_cash_and_reporting
- 20261207040000_phase05_private_documents
- 20261207050000_phase05_business_automation
- 20261207060000_phase05_copilot_and_insights
- 20261207134206_phase05_financial_guards
- 20261207135401_phase05_reader_guards
- 20261207140607_phase05_commercial_corrections
- 20261207142007_phase05_query_pagination

The last migrations retain reviewed corrections as new history: financial decision audit, public RPC grant hardening, project reader alias, credit-note correction, contract-only reporting currencies and correct client-ranking pagination. Existing applied migrations are not rewritten to deploy later fixes.

```mermaid
erDiagram
    WORKSPACE ||--o{ CLIENT : owns
    WORKSPACE ||--o{ BUSINESS_PROFILE : owns
    LEAD }o--o| CLIENT : explicit_conversion
    CLIENT ||--o{ CONTACT : has
    CLIENT ||--o{ COMMERCIAL_DOCUMENT : receives
    BUSINESS_PROFILE ||--o{ COMMERCIAL_DOCUMENT : issues
    COMMERCIAL_DOCUMENT ||--|{ COMMERCIAL_ITEM : snapshots
    COMMERCIAL_DOCUMENT o|--o| PROJECT : accepted_quote
    PROJECT ||--o{ TASK : reuses
    PROJECT ||--o{ MILESTONE : reuses
    PROJECT ||--o{ SCOPE_CHANGE : amends
    CLIENT ||--o{ PAYMENT : pays
    PAYMENT ||--o{ ALLOCATION : allocates
    COMMERCIAL_DOCUMENT ||--o{ ALLOCATION : invoice
    PAYMENT ||--o{ REFUND : preserves_history
    CLIENT o|--o{ EXPENSE : optional_link
    WORKSPACE ||--o{ PRIVATE_DOCUMENT : owns
    WORKSPACE ||--o{ RECURRING_SCHEDULE : configures
    RECURRING_SCHEDULE ||--o{ SCHEDULE_RUN : creates_draft
```

GET /api/business paginates at 50 rows. Business records load only in the business provider; personal Home does not download the financial database. Read APIs have private no-store headers. POST /api/business accepts a strict command union, verifies the real Auth user and owned workspace, locks the business revision and commits records plus audit together. It rejects stale revisions. A stable operation UUID makes retries safe. No service-role key is used at runtime.

## Money and state definitions

All API money is decimal text. PostgreSQL numeric and Decimal.js use half-up rounding. USD/PKR/EUR/GBP/AED/SAR/CAD/AUD use two minor decimals, JPY zero, KWD/BHD three. Pricing inputs permit up to six decimals; final money must reconcile to the currency minor unit.

For each line: round quantity × unit price to currency precision; subtract the explicit flat line discount; compute and round the document percentage discount on the remaining line net; calculate and round line tax on that discounted net. Total = sum of displayed line nets and taxes. Tax defaults to zero and must be entered explicitly. No tax rates or registrations are invented.

Drafts have no number. Issue assigns an issuer/kind/year sequence number inside the same transaction as the snapshot. Counter changes roll back if issue fails. Issued/voided numbers are never reused. New quote revisions get a new number when issued. The original issued snapshot and decision audit remain; all quote revisions share one invoicing ceiling, less already issued invoices/net credits plus relevant approved scope amendments.

Invoice balance = issued invoice total − issued credit notes − current verified payment allocations. Voiding an allocated invoice requires explicit allocation release first. Credits cannot exceed outstanding; release allocation before crediting already allocated amounts. Voiding a reviewed credit restores the corresponding invoice balance without deleting the original credit.

Confirmed cash = verified gross receipts less recorded refunds/reversals. Provider fees remain a separate cost. Unapplied advance = confirmed remaining gross funds less allocations. Partial refunds explicitly release allocations when needed. A reversal releases remaining allocations and preserves original received facts. No command moves money at a bank/provider.

Pipeline is current open opportunity value. Contracted value is linked base project value plus approved changes. Invoiced flow is issued invoices less issued credits in the selected period. Current outstanding/overdue ignore the period filter. Cash expenses count only Paid records by paid date; unpaid costs remain recorded costs. Cash contribution = collections − provider fees − paid expenses. It is not accounting profit, a tax return or revenue recognition.

Currencies are never added. Project cost comparisons include costs in contract currency; other currency costs remain visible separately in Expenses. Monthly trends explicitly show the last 12 calendar months; client/service/project breakdowns are current/all-time as labeled. Business timezone is configurable; manual follow-up/payment form time labels explicitly use Islamabad. No historical FX is assumed.

## Private files and PDFs

hamid-business is a private bucket with a 3 MB limit and PDF/PNG/JPEG/UTF-8 text allowlist. The authenticated server validates signatures, image dimensions, safe names and SHA-256. PDF uploads reject detected scripts/launch/embedded-file actions. Metadata binds a UUID path to a real owned entity. Ready files cannot be overwritten or deleted through the app; a new upload preserves prior evidence.

Downloads proxy through the authenticated server, validate stored hash/size and return private no-store plus attachment/nosniff headers. No public or permanent signed link is generated. Logout revokes app download access; shared URLs still require the owner session. Hosted Storage object policies were exercised inside a metadata-only rollback transaction, including owner access, stranger denial and replacement denial. A complete real production blob upload/download has not been performed because there are no real business records yet; this remains a verification limit.

Issued PDFs read immutable database snapshots; draft PDFs use authoritative stored draft inputs. Local bundled Noto Sans regular/bold fonts use the included SIL OFL license. Logos come from validated private metadata, never arbitrary remote URLs. Preview/download uses the browser PDF viewer, which supports printing. Quote acceptance is a recorded internal decision, not an electronic signature or certified tax invoice.

## Automation and AI operations

Only the existing hamid-phase04-minute Cron job runs. Business scheduling is enabled via the private worker-control business flag. Each recurring schedule and each workflow still needs explicit founder activation. Schedules create Draft invoices or Unpaid expenses, never issued invoices or confirmed funds. Monthly dates clamp and recover their original day; missed periods over 31 days pause for review. Runs retain result IDs, errors and bounded attempts; reviewed failures can be retried.

Business events reuse workflow_events/rules/runs/action_executions. Supported lead, follow-up, quote, invoice, payment, project and retainer events can create internal reminders/follow-up tasks, invoice drafts from accepted quotes and internal payment-message drafts. The existing milestone_completed trigger handles shared project milestones. Quote-to-project creation is explicitly approved in the quote screen. No client communication is sent.

The existing Gemini/voice pipeline handles business intent. Financial totals and rankings query SQL locally. Gemini receives bounded names/IDs/status/currency aggregates, not contacts, bank instructions, private notes or complete tables. Proposed quotes use an actual priced catalog service; invoice drafts require an accepted quote. Approval rebuilds and validates the command against a fresh business revision. Issue/payment confirmation/allocation/refund/void/banking/send actions are absent from the AI schema. The existing daily limits and durable Redis reservation/cache behavior remain.

The live business Gemini check used **1,296 provider-reported tokens**, with no proposal approved. Physical microphone capture/playback was not manually tested during this release; existing voice unit tests and authenticated provider status remain verified.

## Reproducible checks and recovery

- npm run typecheck; npm run lint; npm run build; npm run test:secrets.
- npx tsx --test --test-concurrency=2 tests/*.test.ts — **58 passed**.
- npx tsx scripts/phase05-ui-check.mts — authenticated browser, business writes isolated in real local PostgreSQL, at 1366/768/390 widths. Speech calls are isolated in layout tests.
- node scripts/phase05-live-check.mjs — owner/anonymous, all resources, local money query, no-store, CSRF, invalid commands, missing file and logout; actual reads only.
- node scripts/phase05-ai-live-check.mjs — one live Gemini request, no approval; consumes the configured allowance.
- npx tsx scripts/phase05-pdf-check.mts plus Poppler rendering and phase05-pdf-sheets.mjs — isolated PDF fixtures only.
- Hosted scripts phase05-foundation-check.sql, phase05-hosted-finance-check.sql and phase05-storage-check.sql always roll back fixtures.

Set HAMID_BASE_URL to the intended local production server or existing production URL for browser/live scripts. Never run browser fixtures by bypassing their request isolation.

Supabase advisors show no anonymous SECURITY DEFINER access for the business endpoints. Authenticated SECURITY DEFINER notices are intentional reviewed RPCs with explicit owner checks; private helpers have no ordinary-role execution grants. The pre-existing leaked-password-protection Auth warning remains; no paid upgrade or account-wide Auth change was made. Private RLS-without-policy/unused-index informational notices do not grant access. Existing unrelated indexing advisories are outside this release.

Recovery: run scripts/phase05-disable-business.sql as the authorized operator and revert the existing Vercel deployment if required. It pauses business writes/schedules and business workflows, retains all commercial/audit/file records, and leaves personal productivity running. Re-enabling must review business settings/rules deliberately; no reset, DROP migration, key exposure or full-database restore is part of rollback.

## Required 26-point implementation report

| #   | Area                   | Status and evidence                                                                                                                                                                                      |
| --- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Repository audit       | Completed and tested. Baseline 64d3c53; same Supabase/Vercel; isolated codex/phase05-business branch                                                                                                     |
| 2   | Reused components      | Completed and tested. Existing Auth, shell, tasks/projects/milestones, workflow/Cron, Gemini/voice, approvals and private headers                                                                        |
| 3   | Migrations             | Completed and tested. Ten additive versioned migrations, local tests and hosted application                                                                                                              |
| 4   | Tables                 | Completed and tested. 18 new public tables; existing projects extended; no ID reset                                                                                                                      |
| 5   | RLS                    | Completed and tested. Owner-only reads, command-only DML, private helpers and scoped Storage; stranger/anonymous/cross-client tests                                                                      |
| 6   | Business Workspace     | Completed and tested. Separate native business area; personal Home preserved                                                                                                                             |
| 7   | CRM                    | Completed and tested. Quick add/list/board/filter, history, follow-ups, Lost reason, conversion and duplicate guards                                                                                     |
| 8   | Client 360             | Completed and tested. Contacts/eight tabs, real currency stats, project counts, financial history and private files                                                                                      |
| 9   | Services Catalog       | Completed and tested. Configurable pricing/billing model, inactive state, scope templates and document-specific rate override                                                                            |
| 10  | Quotation Builder      | Completed and tested. Decimal preview/SQL parity, snapshots, revisions, acceptance evidence and shared billing ceiling                                                                                   |
| 11  | PDF generation         | Completed and tested for rendering/snapshot logic. 22 rendered pages inspected. Live issued-record PDF download awaits first genuine business document                                                   |
| 12  | Client Projects        | Completed and tested. Existing task architecture, one conversion per quote, milestones and approved scope-change tasks                                                                                   |
| 13  | Invoices               | Completed and tested. Unique transactional numbering, types, immutable issue, derived balances, credit/void guards and hosted rollback                                                                   |
| 14  | Payment allocation     | Completed and tested. Pending/confirm, partial/multi-invoice, advances, refunds/releases/reversal, scope/currency/issuer guards                                                                          |
| 15  | Revenue Dashboard      | Completed and tested. Period flows/current balances, 12-month graphs, aging, client/service/project breakdowns, separate currencies                                                                      |
| 16  | Expenses               | Completed and tested. Unpaid versus Paid, immutable paid evidence, correction, optional client/project and recurring drafts                                                                              |
| 17  | Business Automation    | Completed and tested. Existing minute job/engine, explicit activation, logs/retries/deduplication; no automatic financial execution                                                                      |
| 18  | AI Business Copilot    | Completed and tested. Actual live Gemini response; local SQL totals/rankings; approved typed draft proposals; no financial execution types                                                               |
| 19  | Financial calculations | Completed and tested. Exact decimal parity, minor units, reconciliation, competing stale writes, revision ceiling, credits/refunds and costs                                                             |
| 20  | Security               | Completed and tested for changed boundaries. Hosted Storage policy rollback passes; full production blob cycle remains unverified                                                                        |
| 21  | Responsive UI          | Completed and tested. 1366/768/390 widths, complete core browser workflow, no page/drawer overflow and original overview retained                                                                        |
| 22  | Production build       | Completed and tested. Next 16.5 build, TypeScript and lint pass; final release build recorded below                                                                                                      |
| 23  | Vercel deployment      | Completed and tested. Existing production deployment is Ready; live founder Auth/API and full desktop/tablet/mobile isolated browser workflow pass                                                       |
| 24  | Known limitations      | Documented. Production real-file/PDF cycle, manual physical microphone/playback, bounded options (profiles 100, clients/services/projects 200), global 50-row list paging and pre-existing Auth advisory |
| 25  | Deferred integrations  | Deferred as intended. Bank/payment processing, email/WhatsApp sending, client portal/public share, e-signature/certified tax invoices, accounting/FX and future team finance roles                       |
| 26  | Recommended next phase | Founder uses genuine sender/client records, then a separate scoped client portal and authorized payment reconciliation/import; no automated external sending until explicitly configured                 |

## 05.14 production rollout — verified

On **7 December 2026**, application commit **dfcd893** was pushed to both GitHub main and codex/phase05-business. The existing Vercel hamid-os project deployed it with state **READY** to [hamid-os.vercel.app](https://hamid-os.vercel.app/) (deployment dpl_4qVdwJiHPgPiH49eZSZzsCkpowfD). No second hosting or Supabase project was created.

Production passed scripts/phase05-live-check.mjs: anonymous denial, verified founder login, all 17 business resources, private no-store responses, a local business money question, malformed-command rejection, foreign-origin rejection, missing-file handling and logout denial. The full Phase 05 browser suite also passed against the production site at **1366×768, 768×1024 and 390×844**, with all fixture business operations isolated in PostgreSQL inside the test process. It exercised CRM changes/conversion, draft issue/acceptance, shared project creation, verified payment allocation, mobile page/drawer width, unsaved draft protection and the original one-screen desktop overview. No browser errors were recorded.

The final local production build, TypeScript and lint checks pass. All **58 tests** pass. A tracked-file secret scan and a scan of **23 generated browser JavaScript files** found no configured private credentials. Next's production trace includes both local Noto Sans fonts and their OFL license for the PDF route.

Supabase migration histories align through **20261207142007**. The one existing minute Cron job remains active; automatic business-worker runs at **19:30 and 19:31 Islamabad time** completed with **zero errors**. Production still has **2 actual tasks, zero projects, zero clients and zero commercial documents** after all rollback checks. The Storage bucket remains private. Genuine billing/client records are intentionally left for the founder to enter.

The pre-existing Auth leaked-password-protection advisory remains documented. Authenticated SECURITY DEFINER notices correspond to the deliberately exposed, owner-checked RPC boundary; no anonymous business RPC execution is granted. No external communication or payment-processing integration was enabled.
