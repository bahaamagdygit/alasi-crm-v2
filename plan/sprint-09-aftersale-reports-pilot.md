# Sprint 9: After-sale, reports and the pilot gate

**Goal.** Customers are followed during the 90-day guarantee, unhappy customers are caught early, lease renewals open on time, stuck requests get proactive contact; management gets the funnel and team performance reports; the pilot office goes live.

**Source files:** `Cycle-06/02-Epic-08-AFS-...md`, `Cycle-06/03-Epic-09-...md`, `Cycle-06/UI-Brief-AfterSale-and-Reports.md`.
**UI reference:** `ui-v2/growth.html` (After-sale and Reports tabs).
**Business docs:** no alasi-docs page covers after-sale, At Risk or the CRM reports yet; rules below are "design file only". Calendar vs working days (Conflict 4), survey expiry 7 days (G-07), InactivityMonths 12 (G-08) and no review gating (D-03) are decisions recorded in the LastCycles master files.

| Task | Plane | Type | Priority | Points | Depends on |
|---|---|---|---|---|---|
| CRM-AFS01-BE | #860 | BE | High | 3 | CRM-ADM02-BE |
| CRM-AFS01-FE | #860 | FE | Medium | 2 | CRM-AFS01-BE |
| CRM-AFS02-BE | #861 | BE | High | 8 | CRM-LNK08-09-BE, CRM-SW14-BE |
| CRM-AFS03-04-BE | #862, #863 | BE | High | 5 | CRM-AFS01-BE, CRM-NTF-BE |
| CRM-AFS03-FE | #862 | FE (customer_web) | High | 5 | CRM-AFS03-04-BE |
| CRM-AFS05-BE | – | BE | High | 8 | CRM-AFS03-04-BE, CRM-WF02-BE |
| CRM-AFS-FE | – | FE | High | 5 | CRM-AFS02-BE, CRM-AFS05-BE |
| CRM-RPT01-BE | – | BE | High | 8 | CRM-LNK06-07-BE, CRM-CMP-SPEND-BE |
| CRM-RPT02-BE | – | BE | High | 3 | CRM-SW17-BE |
| CRM-RPT-FE | – | FE | High | 5 | CRM-RPT01-BE, CRM-RPT02-BE |
| CRM-PILOT-QA | – | QA | Urgent | 3 | all of S1–S9 |

---

## CRM-AFS01-BE: After-sale settings (#860)

`GET / PUT api/crm/after-sale/settings` · `Crm.AfterSale.ManageSettings`

```json
{
  "checkinDays": [7, 30, 60, 85],
  "publicReviewUrl": "https://g.page/r/…/review",
  "leaseRenewalDaysBefore": 14,
  "surveyFrequencyCapDays": 14,
  "surveyLinkExpiryDays": 7,
  "atRiskWindowDays": 90,
  "atRiskComplaintCount": 2,
  "lowRatingMax": 2
}
```

Validation: check-in days ascending, each 1..365; lease days 1..90; cap 1..90; expiry 1..30; window 1..365; count 2..10; `publicReviewUrl` https or empty. Running plans keep their snapshot (D-04).

## CRM-AFS01-FE

Settings page "ما بعد البيع" under CRM settings with the fields above and their limits.

---

## CRM-AFS02-BE: Guarantee check-in plans and lease renewal (#861, RET-03)

- Start on `WorkerHandoverConfirmedEvent` (recruitment / leasing) or transfer trial start; read `WarrantyEndDate` from the contract (default 90 days).
- Recruitment and transfer: one `Call` task per check-in day (calendar days from handover); a task that falls on a weekend or holiday moves to the start of the next working window.
- Leasing: one check-in after handover, then lease renewal.
- Opt-out cancels future check-ins immediately.
- **Lease renewal:** `leaseRenewalDaysBefore` before the contract end, open an opportunity `origin = LeaseRenewal` for the owner with `leaseRenewal { contractId, contractNumber, endsOn }`. If the customer has an open complaint or a last rating ≤ `lowRatingMax`, open a care task first and block the renewal (`Status = BlockedByCare`) until the care task is closed.

`GET api/crm/after-sale/checkins?due=today|overdue|upcoming&assignee=me` · `Crm.AfterSale.ExecuteCheckins` → task list (TaskDto + `checkinDay`, `handoverDate`, `warrantyEndDate`).
`GET api/crm/after-sale/lease-renewals?status=Open|BlockedByCare` · `Crm.Opportunities.View*`.

---

## CRM-AFS03-04-BE: Survey sending and responses (#862, #863)

**Table `crm.CrmSurveys`**: `Id`, `CustomerId`, `Trigger` (`AfterHandover, ComplaintClosed, LeaseEnded`), `RelatedEntityId`, `TokenHash`, `SentAtUtc`, `ExpiresAtUtc`, `Rating null` (1..5), `Comment nvarchar(1000) null`, `AnsweredAtUtc null`, `Status` (`Sent, Answered, Expired`).

- Send only when no survey was sent to the customer in the last `surveyFrequencyCapDays`, and the customer is not suppressed.
- The rating is about the office service, separate from the worker rating; it is stored as `LastCustomerRating` in Customer 360 (separate from synced ISNAD ratings).
- Rating ≤ `lowRatingMax` → urgent care task + notification #15 + At Risk evaluation (AFS-05) + marketing pause.

**Public endpoints** (anonymous, rate limit, `public-endpoint-baseline.txt`):

`GET api/public/crm/surveys/{token}` → `{ "status": "Available", "officeName": "…", "question": "…" }`
`status`: `Available | AlreadyAnswered | Expired | Invalid | Unavailable`.

`POST api/public/crm/surveys/{token}` — `{ "rating": 4, "comment": "خدمة ممتازة" }` → `200` or `409 Crm.Errors.SurveyAlreadyAnswered` / `410 Crm.Errors.SurveyExpired`. Rating 1..5 required, comment ≤ 1000.

## CRM-AFS03-FE: Public survey page (customer_web)

Route `/survey/:token`, tenant from the host, mobile-first, 1–5 stars + optional comment, all 8 states: Available, Already answered, Expired, Invalid link, Unavailable, Loading, Submitting, Error (with retry). Arabic default, English supported.

---

## CRM-AFS05-BE: At Risk engine and stuck requests (SLA-02)

**Table `crm.CrmAtRiskFlags`**: `Id`, `CustomerId`, `RaisedAtUtc`, `RaisedBy` (`SecondComplaint, LowRating`), `ClearedAtUtc null`, `ClearedBy null` (`Auto, Supervisor`), `ClearReason null`, `CareTaskId`.

- Raise: `atRiskComplaintCount` complaints within `atRiskWindowDays`, or a rating ≤ `lowRatingMax`. Creates a supervisor care task, notification #16, red "At Risk" badge on Customer 360 and cards (`flag = AtRisk`), marketing paused.
- Auto-clear: 0 open complaints **and** a later rating ≥ 3. Manual clear: supervisor closes the care task with a reason.

`GET api/crm/after-sale/at-risk?status=Open` · `Crm.AfterSale.ManageAtRisk`
`POST api/crm/after-sale/at-risk/{id}/clear` · `Crm.AfterSale.ManageAtRisk` — `{ "reason": "تم حل المشكلة مع العميل", "rowVersion": "…" }`

**SLA-02:** optional `AlertThenEscalate` timers on operational request stages (config per service stage, `TimerKind = OperationalStuck`). Warning → department notified; escalation → department manager notified + CS task "إبلاغ العميل بالتأخير" (with the `CRM_DELAY_NOTICE` action). The request's status and the 90/120-day operational rules are never changed. Logistics delay/cancel events create the same CS task.

## CRM-AFS-FE: After-sale tab

`growth.html` After-sale tab: check-ins due today / overdue (execute = log contact), At Risk list with clear action, lease renewal cards (blocked example shows the care task link), survey preview with a state switcher for the 8 states.

---

## CRM-RPT01-BE: Funnel, channels and campaigns report (M18 read copy)

Runs on the separate reporting read copy (refresh ≤ 5 min). Grouping always by `CrmStandardStage`, never by stage name.

`GET api/crm/reports/funnel` · `Crm.Reports.ViewFunnel`
Query: `from`, `to` (Riyadh dates), `channel`, `campaignId`, `service`, `branchId`, `employeeId`, `includePreCrmRequests` (bool).

```json
{
  "dataAsOfUtc": "2026-12-26T09:58:00Z",
  "stages": [
    { "code": "Lead", "count": 1248, "conversionToNext": 0.71, "avgWorkingMinutesToNext": 95 },
    { "code": "Contacted", "count": 886 }, { "code": "Qualified", "count": 402 }, { "code": "Opportunity", "count": 402 },
    { "code": "RequestCreated", "count": 188 }, { "code": "Paid", "count": 141 }, { "code": "Delivered", "count": 96 }, { "code": "PassedGuarantee", "count": 61 }
  ],
  "lossReasons": [{ "reasonId": "lr8...", "nameAr": "السعر", "systemMapping": "Price", "count": 54 }],
  "byChannel": [{ "channel": "WhatsApp", "leads": 512, "paid": 66, "guaranteeReturnRate": 0.03 }],
  "campaigns": [{ "campaignId": "cp1...", "name": "…", "spendSar": 32500.00, "cplSar": 60.19, "cpaSar": 792.68, "netRevenueSar": 665000.00, "roas": 20.46 }]
}
```

Date accounting: leads in their arrival period, payments in the finance confirmation period, refunds deducted in the refund confirmation period. Scope: management and marketing = company; supervisors = their branches; sales employees have no access.

`GET api/crm/reports/funnel/drilldown?stage=&…same filters…&skipCount=&maxResultCount=` → record list.
`GET api/crm/reports/funnel/export` · `Crm.Reports.ViewFunnel` + `Crm.Export` → `.xlsx`, masked.

## CRM-RPT02-BE: Team performance report

`GET api/crm/reports/team-performance` · `Crm.Reports.ViewTeamPerformance` · `from`, `to`, `branchId`, `teamId`

```json
{ "dataAsOfUtc": "…", "rows": [{ "employee": { "id": "u1...", "name": "سارة", "isActive": true },
  "avgFirstResponseWorkingMinutes": 14, "contactAttemptsPerLead": 1.8, "tasksCompleted": 212, "tasksOverdue": 9,
  "leadToPaidRate": 0.12, "slaMisses": 6, "guaranteeReturns": 1,
  "activityLogLink": "/crm/control-tower?tab=activity&employeeId=u1...&from=2026-12-01&to=2026-12-26" }] }
```

Results count for the owner at the moment the outcome happened (reassignment rule). Sales employees see their own row only. Export as RPT-01. Sales targets and commissions stay in `Sales`.

## CRM-RPT-FE: Reports tab

`growth.html#reports` (route fragment, opens on first click): "last update" badge from `dataAsOfUtc`, export button only with `canExport`, 8-stage funnel with conversion and working time, loss reasons bars, channel and campaign ROI tables, drill-down on every number, team performance table with "عرض في سجل النشاط ↗" per row.

---

## CRM-PILOT-QA: Phase 1 pilot go-live gate

Run in 1–2 pilot offices for 2 weeks. Phase 2 (automatic ad spend, call recording and AI QA, loyalty) does not start until all four pass:

- [ ] Every new lead gets an owner and a follow-up task in < 60 s.
- [ ] The supervisor sees team movement and bottlenecks (Control Tower + activity log) and SLA alerts (Today) live.
- [ ] RPT-01 shows the correct funnel (Lead → Paid → Guarantee) per channel and campaign.
- [ ] The pilot office stopped using Excel sheets to follow leads.
