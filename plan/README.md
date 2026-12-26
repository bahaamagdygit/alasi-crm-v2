# CRM v2: sprint plan and backend/frontend contracts

## Summary (read this first)

**What will be built.** The rest of the CRM module, from the moment a lead arrives until the customer passes the guarantee period:

- Sprint 1: CRM permissions and the 7 default roles, plus UTM/promo capture on the customer website and the mobile app.
- Sprint 2: The workflow engine for the 3 CRM pipelines: stages, SLA timers on working hours, distribution rules, and the safe transition gateway.
- Sprint 3: The lead intake engine (raw queue, cleaning, matching, scoring, distribution) and the fast read APIs for the kanban board.
- Sprint 4: Engine admin screens (duplicate review, set-aside, priority settings) and the leads workspace (board, table, drawer, manual lead, contact attempts).
- Sprint 5: Lead gates (assign, qualify with atomic convert, nurturing, close) and the shared tasks and follow-up plan panel.
- Sprint 6: The opportunities workspace (CV sharing, selection, locked Won, Lost with offer snapshot), the Today page and the Control Tower with the activity log.
- Sprint 7: The link to Esnad requests and finance (create request, auto-link, payment sync, attribution, post-delivery events) and the WhatsApp bridge.
- Sprint 8: Campaigns with ROAS, win-back and the 22 CRM notifications.
- Sprint 9: After-sale (check-ins, public survey, lease renewal, At Risk, stuck requests), the two CRM reports and the pilot go-live gate.

Each sprint is two weeks. Each sprint file lists its tasks; each task has an ID, priority, estimate, dependencies and the exact contract between backend and frontend (routes, permissions, request and response JSON, errors, events).

**Files in this folder**

| File | What is in it |
|---|---|
| `README.md` | This summary, the sprint table, the dependency graph, the data model, conventions and open decisions |
| `sprint-01-foundation.md` … `sprint-09-aftersale-reports-pilot.md` | The tasks of each sprint with their full contracts |
| `api-catalog.md` | Every new endpoint in one table (method, route, permission, sprint, task) |
| `plane-import.csv` | One row per task, ready to copy into Plane (title, cycle, priority, estimate, depends on, labels) |

**Already built, not in this plan** (from `Cycle-01/00-Baseline-Completed-Settings.md` and the alasi-docs page `services/crm/01-overview-and-status.md`):
module setup (ADM-01), working calendar and `CrmWorkingTimeCalculator` (ADM-05), qualification fields (ADM-06), loss reasons (ADM-07), timer settings (ADM-08), follow-up rules and templates (ADM-09), customer sources (LNK-01), Customer 360 / draft customer / timeline / household links (SW-01..03 part 1), WhatsApp core (85%, `#1082` still in progress).

### Sprint table

| Sprint | Name | Tasks | Points | Main output | Starts after |
|---|---|---|---|---|---|
| S1 | Foundation and permissions | 7 | 34 | Permission tree, 7 roles, masking, UTM capture | – |
| S2 | Workflow engine | 9 | 55 | 3 pipelines, SLA timers, distribution rules, transition gateway | S1 (ADM-02) |
| S3 | Intake engine and kanban APIs | 9 | 55 | Lead in < 60 s, board/cards/gates/journey/control-tower APIs | S2 |
| S4 | Engine screens and leads workspace | 10 | 50 | Duplicate review, set-aside, leads board + table + drawer, manual lead, log contact | S3 |
| S5 | Lead gates and tasks | 10 | 50 | Assign, qualify + convert, nurturing, close, tasks panel, follow-up plan | S4 |
| S6 | Opportunities, Today, Control Tower | 12 | 60 | Opportunities board, CV share, Won lock, Lost snapshot, Today, Control Tower, activity log | S5 |
| S7 | Esnad link and WhatsApp | 12 | 63 | Create request, auto-link, association review, payment sync, attribution, post-delivery events, WA bridge | S6 (parts can start after S3) |
| S8 | Campaigns and notifications | 8 | 42 | Campaign lifecycle, spend, ROAS, win-back, 22 notifications | S7 (LNK-07) |
| S9 | After-sale, reports, pilot | 11 | 55 | Check-ins, survey page, lease renewal, At Risk, SLA-02, RPT-01, RPT-02, pilot gate | S7, S8 |

### Dependency graph (epics)

```mermaid
flowchart TD
  ADM02["S1 ADM-02 Permissions #741"] --> WF01["S2 WF-01 Pipelines"]
  ADM02 --> LNK02["S1 LNK-02 UTM #810"]
  WF01 --> WF02["S2 WF-02 SLA timers"]
  WF01 --> WF04["S2 WF-04 Transition gateway"]
  WF01 --> WF03["S2 WF-03 Distribution"]
  WF02 --> ENG["S3 ENG-01..04 Intake engine"]
  WF03 --> ENG
  WF04 --> WF05["S3 WF-05 Kanban APIs"]
  LNK02 --> ENG
  ENG --> ENG05["S4 ENG-05 Engine screens"]
  WF05 --> SW04["S4 SW-04..06 Leads workspace"]
  ENG --> SW04
  SW04 --> SW07["S5 SW-07..10 Lead gates"]
  SW04 --> SW14["S5 SW-14/15 Tasks"]
  SW07 --> SW11["S6 SW-11..13 Opportunities"]
  SW14 --> SW16["S6 SW-16 Today"]
  WF05 --> SW17["S6 SW-17 Control Tower"]
  SW11 --> LNK03["S7 LNK-03..10 Esnad bridge"]
  ENG --> WA["S7 WA-02/03 + CvShare"]
  SW11 --> WA
  LNK03 --> CMP["S8 Epic 06 Campaigns"]
  LNK02 --> CMP
  SW14 --> NTF["S8 Epic 07 Notifications"]
  LNK03 --> AFS["S9 Epic 08 After-sale"]
  NTF --> AFS
  CMP --> RPT["S9 Epic 09 Reports"]
  SW17 --> RPT
  AFS --> GATE["S9 Pilot go-live gate"]
  RPT --> GATE
```

### New and changed tables

```mermaid
erDiagram
  CrmInboundEvents ||--o{ CrmLeads : "creates or attaches to"
  CrmInboundEvents ||--o{ CrmAttributionTouches : "carries"
  Customers ||--o{ CrmLeads : "has"
  Customers ||--o{ CrmContactIdentities : "has"
  Customers ||--o{ CrmDuplicateReviewTasks : "candidate in"
  CrmLeads ||--o| CrmOpportunities : "converts to"
  CrmLeads ||--o{ CrmLeadAssignmentLogs : "assigned via"
  CrmLeads ||--o{ CrmContactAttempts : "contacted via"
  CrmLeads ||--o| CrmNurturingStates : "nurtured in"
  CrmOpportunities ||--o{ CrmCvShares : "shares"
  CrmOpportunities ||--o{ CrmOfferSnapshots : "keeps on Lost"
  CrmOpportunities ||--o{ CrmRequestLinks : "linked to Esnad request"
  CrmOpportunities ||--o{ CrmAssociationReviewTasks : "candidate in"
  CrmStatusTransitionLogs }o--|| CoreServiceFlowStages : "to stage"
  CrmSlaTimerInstances }o--|| CoreServiceFlowStages : "for stage"
  CrmSlaTimerInstances ||--o{ CrmSlaMissLogs : "logs misses"
  CrmSalesTeams ||--o{ CrmSalesTeamMembers : "has"
  CrmSalesTeams ||--o{ CrmDistributionRules : "target of"
  CrmTasks }o--o| CrmFollowUpPlanInstances : "step of"
  CrmIntegrationEvents ||--o{ CrmTimelineEntries : "writes"
  CrmCampaigns ||--o{ CrmCampaignKeys : "has"
  CrmCampaigns ||--o{ CrmCampaignSpends : "has"
  CrmSurveys }o--|| Customers : "sent to"
  CrmAtRiskFlags }o--|| Customers : "flags"

  CoreServiceFlowStages {
    int CrmStandardStage "new column 1..10"
    bool IsSystemLocked "new"
    bool IsSystemTransitionOnly "new"
    bool RequiresLossReason "new"
    int WarnAfterMinutes "new"
    int EscalateAfterMinutes "new"
  }
  CrmLeads {
    guid Id
    guid CustomerId
    int Service
    guid StageId
    guid OwnerId
    guid BranchId
    int PriorityScore
    string PriorityReasonsJson
    int ContactAttempts
    bytes RowVersion
  }
  CrmOpportunities {
    guid Id
    guid SourceLeadId
    int Origin
    guid StageId
    decimal EstimatedValueSar
    guid ContractingPartyId
    guid VisaOwnerId
    bytes RowVersion
  }
```

Full columns of every table are in the task that creates it.

### Main business rules (short)

- A lead becomes an opportunity only through the Qualify gate (atomic convert). Nobody can move a card to **Won** by hand; only confirmed finance payments do it, and a refund or a warranty return reverses it once.
- A customer has at most one open lead per service. A phone match alone never merges customers; it opens a duplicate review.
- SLA timers count working hours from the working calendar. Escalation only alerts (and can auto-reassign a New lead); it never closes a record.
- Lost is blocked while the opportunity has an active Esnad request (Submitted, Reserved, ContractSigned, PartiallyPaid, Paid, InProcess, Arrived, Delivered).
- `No Answer` never closes a lead; at max attempts (3) it moves to Nurturing. Nurturing closes the lead after 180 working days or 3 postpones.
- Every rule is enforced on the server. The frontend never computes SLA, never hides data by itself: masked fields come back `null`.
- Settings changes apply to new timers and new records only; running timers and closed records never change (D-04).

### Not included

- Phase 2: automatic ad spend import (Meta/TikTok/Snap APIs), call recording and AI QA, loyalty.
- Sales targets and commissions (they stay in the `Sales` module).
- WhatsApp core work already built or in progress (`#753`…`#1082`).

### Waiting for approval

1. **Permission names.** The frontend already uses `Crm.Leads.Create`, `Crm.Leads.ViewList`, `Crm.Leads.ViewDetails`, `Crm.Leads.ReviewMatches`, `Crm.Leads.Export` (`alasi/projects/core`). ADM-02 names them `Leads.CreateManual`, `Leads.ViewMy`, `Leads.ResolveDuplicates` and one global `Crm.Export`. Sprint 1 task `CRM-ADM02-BE` assumes the ADM-02 names win and the old ones are renamed in the same change; the backend lead must confirm.
2. **Lead list API.** The frontend already calls `GET api/crm/leads`, `/summary`, `/customer-matches`, `/inquiries`, `/match-reviews` (still on mock data). This plan keeps those routes for the table and manual lead, and adds `api/crm/pipelines/*` (WF-05) for the board. Confirm both stay.
3. **Concurrency field.** The source docs say `RowVersion`. ABP entities in alasi-Backend usually use `ConcurrencyStamp`. The contracts below write `rowVersion`; rename to `concurrencyStamp` if the backend keeps ABP's name.
4. The alasi-docs CRM pages (`services/crm/01..04`) are `docStatus: review`, not approved. Page 03 says the engine and opportunity flow are "approved design, not implemented". The rules in this plan come from the LastCycles design files and agree with page 03; any rule that only exists in LastCycles is marked "design file only" in its task.

---

## Conventions used in every contract

### Ids, task naming and priority

- Task id: `CRM-<STORY>-<BE|FE|QA>`, for example `CRM-SW08-FE`. When a Plane ticket already exists its number is kept (`#774`).
- Priority (Plane values): **Urgent** blocks other tasks in the same or next sprint; **High** is on the critical path of the pilot gate; **Medium** is needed for the pilot but nothing waits on it; **Low** can move to the next sprint.
- Estimate: story points (1, 2, 3, 5, 8, 13). 13 means the task should be split if it does not fit one developer in one sprint.
- "Depends on" means the task cannot be merged before those tasks are merged. The frontend may start earlier against the contract with a mock, but it is merged only when the backend task is merged.

### HTTP

- Base path: `api/crm` (the existing `CRM_API` constant in `PS/crm`). Workflow designer routes stay under `api/workflow/service-flow-designer`.
- Every endpoint needs a signed-in tenant user and the named permission. No CRM endpoint works on the host side. The only anonymous endpoints are the CV share page and the survey page; both use a 128-bit random token, have an expiry, a rate limit, and are added to `public-endpoint-baseline.txt`.
- Paged lists: request `skipCount`, `maxResultCount` (max 100, server-enforced), `sorting`; response `{ "items": [], "totalCount": 0 }`.
- Cursor lists (kanban columns): request `cursor`, `limit` (max 50); response `{ "items": [], "nextCursor": "string|null" }`.
- Dates: UTC ISO 8601 in the JSON. The frontend shows them in Riyadh time with the `@alasi/core` date helpers.
- Money: `decimal` SAR, two decimals, field name ends in `Sar`.
- Concurrency: every write on a lead, opportunity, task or timer sends `rowVersion`; a stale value returns `409` with code `Crm.Errors.ConcurrencyConflict`.
- Idempotency: every command that creates something or moves a stage accepts the header `X-Idempotency-Key` (uuid). The same key within 24 h returns the first result.
- Masked fields (no `ViewContactInfo`, `ViewIdentityInfo`, `ViewFinancialSummary`, `ViewComplaintsAndRatings`) come back as `null` and are never in logs.

### Errors

ABP error body, the same one the frontend error interceptor already reads:

```json
{
  "error": {
    "code": "Crm.Errors.WonStageIsSystemOnly",
    "message": "Won is set automatically when the first confirmed payment arrives.",
    "details": null,
    "data": { "gates": [] }
  }
}
```

- `400` validation (field errors in `validationErrors`), `403` missing permission or scope, `404` not found in the caller's tenant/scope (a record in another branch also returns 404, so its existence is not leaked), `409` concurrency or state conflict, `422` a gate stopped a transition (the gates are in `data.gates`).
- The frontend always shows the backend `message`; the localized fallback is used only when there is no message.

### Realtime (SignalR)

One CRM hub group per tenant and branch, joined on the server after the permission check (`crm:{tenantId}:{branchId}`), plus one per user (`crm-user:{userId}`). Event names and payloads are listed in the task that raises them.

### Frontend

- Code goes in `alasi/projects/PS/crm` (pages, components, services, models), one lib structure as today.
- Menu entries go through `menu.ts` with a `MenuPermissions` entry (see `CLAUDE.md`, "Adding a page or module").
- Every text goes in `ar-locale-parts` and `en-locale-parts`.
- The v2 prototype screens in `LastCycles/ui-v2/*.html` (live copy: `https://bahaamagdygit.github.io/alasi-crm-v2/`) are the visual reference for each screen.
