  # Sprint 3: Intake engine and kanban APIs

**Goal.** Any inbound contact becomes a clean, matched, scored and assigned lead in under 60 seconds, and the board can read thousands of records fast.

**Source files:** `Cycle-02/01-ENG-01-to-05-...md`, `Cycle-02/02-WF-01-to-05-...md` (WF-05).
**Business docs:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (review) — describes the 8-step engine; the code agrees that it is not built yet. The existing frontend already calls `api/crm/leads/customer-matches`, `/inquiries` and `/match-reviews` (on mock data); this sprint makes them real.

| Task | Type | Priority | Points | Depends on |
|---|---|---|---|---|
| CRM-ENG01-BE | BE | Urgent | 8 | CRM-ADM02-BE |
| CRM-ENG02-BE | BE | Urgent | 5 | CRM-ENG01-BE |
| CRM-ENG03-BE | BE | Urgent | 8 | CRM-ENG02-BE, CRM-LNK02-BE |
| CRM-ENG04-BE | BE | Urgent | 8 | CRM-ENG03-BE, CRM-WF02-BE, CRM-WF03-BE |
| CRM-ENG-INTAKE-BE | BE | High | 5 | CRM-ENG01-BE |
| CRM-WF05-BE-BOARD | BE | Urgent | 8 | CRM-WF04-BE |
| CRM-WF05-BE-GATES | BE | Urgent | 5 | CRM-WF04-BE |
| CRM-WF05-BE-JOURNEY | BE | High | 5 | CRM-WF04-BE |
| CRM-S3-QA | QA | High | 3 | all above |

---

## CRM-ENG01-BE: Raw inbound events and durable queue

**Table `crm.CrmInboundEvents`**

| Column | Type | Notes |
|---|---|---|
| `Id` | guid | |
| `Provider` | nvarchar(32) | `WebForm, MobileApp, ContactUs, RegisterNoRequest, Manual, WhatsApp, MetaLeadAd` |
| `ExternalEventId` | nvarchar(128) | unique with `Provider` (idempotency) |
| `PayloadJson` | nvarchar(max) | raw, encrypted at rest; never logged |
| `Status` | int | `Pending=1, Processed=2, SetAside=3, Unrouted=4, Failed=5` |
| `SetAsideReason` | nvarchar(64) null | `InvalidPhone, SpamKeyword, TestData, RapidDuplicate` |
| `ResultLeadId` | guid null | |
| `Attempts`, `LastError` | int, nvarchar(500) null | error text without PII |
| `ReceivedAtUtc`, `ProcessedAtUtc` | datetime2 | kept 90 days, then purged |

**Worker (separate host, H7).** Picks `Pending` rows in batches with a distributed lock, runs steps ENG-02..04, sets `Processed` with `ResultLeadId`. On a technical error: exponential retry (5 attempts), then `Failed` + alert. Replaying a processed event never creates a second lead.

**Contract (internal producer)** — `ICrmInboundEventWriter.WriteAsync(provider, externalEventId, payload, attribution)`; used by ENG-INTAKE and WA-02. No HTTP endpoint for writing.

---

## CRM-ENG02-BE: Normalize and resolve the customer

- Phone to E.164 with `libphonenumber` (default region SA). Email lower-cased and trimmed.
- **Table `crm.CrmContactIdentities`**: `Id`, `CustomerId`, `Kind` (`Phone, Email, WaBsuid, LeadgenId`), `Value` (normalized), unique `(TenantId, Kind, Value)`.
- Matching:
  - National id / iqama match → auto-link to that customer.
  - Phone-only or name-only match → link nothing, create a `CrmDuplicateReviewTask` (S4) and continue with a draft customer flagged `PendingReview`.
  - No match → create a draft customer (`Customer.IsDraft = true`) in the shared Customers module.
- Never merge silently. Never log phone, id or message text.

---

## CRM-ENG03-BE: Clean, enrich, classify and score

- **Clean:** invalid phone, spam/test keywords (from priority settings, S4) → `SetAside` with reason. Same customer + service + channel within the rapid-duplicate window (default 10 min) → attach to the first event.
- **Enrich:** source, channel, campaign key, promo code (from attribution), branch (city map or default branch), `LastSalesOwnerId` of the customer.
- **Classify:** service, nationality, profession, visa status from form fields, WhatsApp menu answers or keywords. Unknown stays empty; never reject.
- **Score:** sum of active rules, each with a reason shown on the card.

Default rules (editable in S4):

| Rule | Points |
|---|---|
| Returning customer | +30 |
| Visa issued | +25 |
| Priority campaign | +20 |
| Saudi mobile number | +10 |

Score ≥ 50 → `High` priority (first response SLA 15/30 min instead of 30/60).

Stored on the lead: `PriorityScore`, `Priority` (`Normal, High`), `PriorityReasonsJson` (`[{ "code": "ReturningCustomer", "points": 30 }]`).

---

## CRM-ENG04-BE: Create the lead and distribute it

**Rules**
- One open lead per customer per service: if one exists, attach the event to it (timeline entry) instead of creating a new lead.
- Blacklisted or suspended customer: never auto-assigned to a normal rep; goes to the supervisor queue with a red warning.
- Walk-in (D-02): manual lead with channel `BranchVisit` / `WalkIn`, the creator is an eligible rep in that branch, and `assignToMe = true` → assign to the creator.
- Otherwise, first match wins:
  1. `LastSalesOwner` when `PreferLastOwnerForReturningCustomer` is on and that user is available.
  2. WF-03 rules by `PriorityOrder`.
  3. Exclude users on leave, absent, or out of shift (HR attendance contract).
  4. Pick by `RoundRobin` or `LowestOpenLoad`, skipping members at `MaxOpenLeadsCap`.
  5. Nobody available → `Unassigned Queue` + immediate supervisor alert (no after-hours hold).
- Writes `crm.CrmLeadAssignmentLogs` (`LeadId`, `FromUserId null`, `ToUserId null`, `Reason` (`Engine, WalkIn, Manual, SlaAutoReassign, Bulk`), `ActorUserId null`, `OccurredAtUtc`), starts the first-response timer, starts the ADM-09 plan.

**SignalR** to the branch group:

```json
{ "event": "CrmLeadCreated", "leadId": "l1...", "stageId": "s1", "ownerId": "u1...", "service": "recruitment" }
```

and to the owner's user group `CrmLeadAssigned { leadId }`.

**Acceptance criteria**
- Event received → lead visible on the board in < 60 s (p95) with 200 events/minute.
- HR leave is respected; when all members are away the lead is unassigned and the supervisor alerted.

---

## CRM-ENG-INTAKE-BE: Connect the channels to the engine

Each channel writes an inbound event; none of them calls the engine directly.

| Channel | Trigger | `Provider` |
|---|---|---|
| Customer website forms / ContactUs | existing ContactUs command | `ContactUs` / `WebForm` |
| Register without request | job: registered 24 h ago, no request | `RegisterNoRequest` |
| Mobile app | same commands from the app | `MobileApp` |
| Manual lead (SW-05) | `POST api/crm/leads/inquiries` | `Manual` |

**Contract — manual lead (existing route, made real)**

`POST api/crm/leads/customer-matches` · `Crm.Leads.CreateManual`

```json
{ "mobileNumber": "+966551234567", "identityType": null, "identityNumber": null }
```

```json
{ "matches": [{ "customerId": "c1...", "displayName": "نورة الحربي", "maskedMobile": "05••••4567", "openLeads": 1, "requests": 2, "matchKind": "Phone" }] }
```

`POST api/crm/leads/inquiries` · `Crm.Leads.CreateManual` · header `X-Idempotency-Key`

```json
{
  "customerId": null,
  "customerName": "نورة الحربي",
  "mobileNumber": "+966551234567",
  "identityType": "NationalId", "identityNumber": "1023456789",
  "service": "recruitment", "branchId": "3f1c...",
  "sourceCode": "WALKIN", "channel": "BranchVisit",
  "campaignId": null, "inquirySummary": "تبي عاملة من الفلبين",
  "assignToMe": true
}
```

Response (one of 5 outcomes, `outcome` is an enum):

```json
{ "outcome": "NewLeadCreated", "leadId": "l9...", "inboundEventId": "e3...", "message": "تم إنشاء العميل المحتمل" }
```

`outcome`: `NewLeadCreated | AssociatedWithOpenLead | CustomerMatchRequiresReview | SubmittedForProcessing | Failed`. The manual path runs the engine inline (with a 5 s budget) and falls back to `SubmittedForProcessing`.

**Validation (400):** `customerName` not blank; `mobileNumber` valid E.164; `identityType` required when `identityNumber` is set; `service`, `branchId` (one of the user's branches), `sourceCode` (active LNK-01 source), `channel` required; `campaignId` must be an active campaign; `assignToMe` only with `BranchVisit` / `WalkIn` (`Crm.Errors.AssignToMeNotAllowed`).

---

## CRM-WF05-BE-BOARD: Board and column cards

`GET api/crm/pipelines/board` · `Crm.Leads.View*` or `Crm.Opportunities.View*` (by `entityType`)

Query: `entityType=Lead|Opportunity`, `service=recruitment|leasing|transfer|all`, `scope=My|Team|Unassigned|All`, `view=` (saved view code), `search=`, `ownerId=`, `sourceCode=`, `campaignId=`, `priority=`, `slaStatus=`.

```json
{
  "entityType": "Lead",
  "flowVersion": 3,
  "columns": [
    {
      "stageId": "s2", "code": "CRM_LEAD_CONTACTING", "nameAr": "قيد التواصل", "nameEn": "Contacting",
      "crmStandardStage": 2, "isSystemLocked": false, "isSystemTransitionOnly": false,
      "summary": {
        "totalCount": 214, "totalEstimatedValueSar": 1284000.00, "slaWarningCount": 12,
        "rottingCount": 7, "conversionRate": 0.41,
        "repCounts": [{ "userId": "u1...", "name": "سارة", "count": 38 }]
      },
      "cards": [ "…15 cards, LeadCardDto…" ],
      "nextCursor": "eyJzIjoxNzM1Mj..."
    }
  ],
  "savedViewCounts": { "allOpen": 1248, "slaBreached": 51, "unassigned": 19, "mine": 48, "nurturing": 212, "callsToday": 92, "duplicateReview": 4 }
}
```

**`LeadCardDto`**

```json
{
  "id": "l1...", "number": "L-10422", "rowVersion": "AAAAAAAB9Hc=",
  "customer": { "id": "c1...", "name": "نورة الحربي", "isVip": false, "flag": null, "maskedMobile": "05••••4567" },
  "service": "recruitment", "inquiryLabel": "استقدام · الفلبين",
  "estimatedValueSar": 16500.00, "priority": "High", "priorityScore": 55,
  "priorityReasons": [{ "code": "ReturningCustomer", "points": 30 }],
  "contactAttempts": 2, "maxContactAttempts": 3,
  "owner": { "id": "u1...", "name": "سارة" },
  "nextStep": { "type": "Call", "dueAtUtc": "2026-12-26T11:00:00Z" },
  "sla": { "status": "Warning", "warningDeadlineUtc": "…", "escalationDeadlineUtc": "…", "timerKind": "FirstResponse" },
  "daysInStage": 2, "isRotting": false,
  "source": { "code": "META", "name": "ميتا" },
  "allowedTargetStageIds": ["s3", "s5", "s6"]
}
```

`flag`: `null | Blacklist | Suspended | AtRisk`. `allowedTargetStageIds` come from `CoreServiceFlowAvailableSteps`, so the frontend never offers an illegal move.

`OpportunityCardDto` = same base plus `origin`, `requestRef` (`{ id, number, status }` or null), `cvHold` (`{ expiresAtUtc }` or null), `selectedOptionLabel`.

`GET api/crm/pipelines/columns/{stageId}/cards` · same permissions · `?entityType=&cursor=&limit=15&sort=sla|value|rotting|newest` + same filters → `{ "items": [LeadCardDto], "nextCursor": "…|null" }`.

**Acceptance criteria:** < 200 ms p95 with 1 000+ records per column; filters and scope applied on the server; masked fields `null`.

---

## CRM-WF05-BE-GATES: Pre-flight gates and stage change

`GET api/crm/pipelines/cards/{entityType}/{id}/transition-gates?targetStageId=` · view permission of the entity

```json
{
  "allowed": false,
  "isSystemOnly": false,
  "missingQualificationFields": ["nationality", "visaStatus"],
  "requiresLossReason": false,
  "lossReasonCategory": null,
  "hasActiveRequestBlocker": false,
  "activeRequest": null,
  "requiredModal": "Qualify"
}
```

`requiredModal`: `None | Qualify | CloseLead | Nurturing | Reassign | CvShare | Lost | WonLocked | ActiveRequestBlocked`. The frontend opens that modal; it never decides by itself.

`PATCH api/crm/pipelines/cards/{entityType}/{id}/stage` · header `X-Idempotency-Key` · permission: the action's key (e.g. `Leads.Qualify` for Qualified, `Leads.Close` for Closed, `Opportunities.CloseLost` for Lost, else `Leads.LogContact` / `Opportunities.PresentOptions`)

```json
{ "targetStageId": "s3", "rowVersion": "AAAAAAAB9Hc=", "reason": null, "payload": null }
```

`payload` carries the gate data when the move comes from a modal (qualification answers, loss reason, snapshot); the modal endpoints in S5/S6 call the same service.

`200` → the updated card. `422` →

```json
{ "error": { "code": "Crm.Errors.TransitionBlocked", "data": { "gates": [
  { "gate": "G-QUAL", "code": "Crm.Errors.QualificationIncomplete", "missingFields": ["visaStatus"] }
] } } }
```

`409 Crm.Errors.ConcurrencyConflict` → the frontend reloads the card.

---

## CRM-WF05-BE-JOURNEY: Journey and control tower

`GET api/crm/pipelines/cards/{entityType}/{id}/journey` · view permission + `Crm.Timeline.View`

```json
{
  "steps": [
    { "stageId": "s1", "entityType": "Lead", "entityId": "l1...", "nameAr": "جديد", "enteredAtUtc": "…", "leftAtUtc": "…",
      "dwellWorkingMinutes": 42, "dwellCalendarMinutes": 42, "actor": { "kind": "CrmEngine", "name": null },
      "arrowType": "normal", "reason": null },
    { "stageId": "o1", "entityType": "Opportunity", "entityId": "o7...", "nameAr": "عرض السير", "arrowType": "convert" },
    { "stageId": "o2", "entityType": "Opportunity", "nameAr": "اختيار", "arrowType": "return", "reason": "CvHold24hExpired" }
  ]
}
```

An opportunity's journey starts with its source lead's steps.

`GET api/crm/pipelines/control-tower` · `Crm.ControlTower.View` · `?entityType=Lead|Opportunity&service=&branchId=`

```json
{
  "stages": [{ "stageId": "s2", "nameAr": "قيد التواصل" }],
  "reps": [{ "userId": "u1...", "name": "سارة", "isActive": true, "openCount": 38, "cap": 40, "slaOnTimePercent": 0.92, "avgFirstResponseWorkingMinutes": 14 }],
  "cells": [{ "stageId": "s2", "userId": "u1...", "count": 12, "valueSar": 198000.00, "slaLateCount": 1 }],
  "unassigned": [{ "stageId": "s1", "count": 19, "valueSar": 0, "slaLateCount": 4 }]
}
```

Drill-down reuses `columns/{stageId}/cards?ownerId=`.

---

## CRM-S3-QA

- Load: 200 events/min for 30 min; p95 event → board < 60 s; board and columns < 200 ms.
- Idempotency: the same `(Provider, ExternalEventId)` twice → one lead.
- Matching: id match links; phone match opens a review; no silent merge.
- Tenant isolation and H11 log check (no phone/id/message text in logs).
