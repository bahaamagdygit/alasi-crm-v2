# Sprint 6: Opportunities, Today and Control Tower

**Goal.** Reps work opportunities with tracked CV sharing and recorded selections, Won is locked to finance, Lost keeps an offer snapshot; reps start their day on Today; supervisors see load per stage and rep and the team activity log.

**Source files:** `Cycle-04/01-SW-11-13-...md`, `Cycle-04/02-SW-14-17-...md` (SW-16, SW-17), `Cycle-04/UI-Brief-Opportunities-Today-Control.md`, `Cycle-05/02-WA-Bridge-...md` (CrmCvShare).
**UI reference:** `ui-v2/opportunities.html`, `ui-v2/today.html`, `ui-v2/control-tower.html`.
**Business docs:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (review): opportunity lifecycle and alternative paths. The 24 h CV hold and the G-03 status list are "design file only".

| Task | Plane | Type | Priority | Points | Depends on |
|---|---|---|---|---|---|
| CRM-SW11-BE | #780 | BE | High | 5 | CRM-WF05-BE-BOARD |
| CRM-SW11-FE | #780 | FE | Urgent | 8 | CRM-SW11-BE, CRM-SW04-FE-BOARD (shared components) |
| CRM-CVSHARE-BE | – | BE | High | 8 | CRM-SW11-BE |
| CRM-CVSHARE-FE | – | FE + customer_web | High | 5 | CRM-CVSHARE-BE |
| CRM-SW12-BE | #781 | BE | High | 5 | CRM-CVSHARE-BE |
| CRM-SW12-FE | #781 | FE | Medium | 3 | CRM-SW12-BE |
| CRM-SW13-BE | #784 | BE | High | 5 | CRM-WF04-BE |
| CRM-SW13-FE | #784 | FE | High | 3 | CRM-SW13-BE |
| CRM-SW16-BE | #789 | BE | High | 5 | CRM-SW14-BE |
| CRM-SW16-FE | #789 | FE | High | 5 | CRM-SW16-BE, CRM-SW14-15-FE |
| CRM-SW17-BE | #790 | BE | Medium | 3 | CRM-WF05-BE-JOURNEY |
| CRM-SW17-FE | #790 | FE | High | 5 | CRM-SW17-BE |

---

## CRM-SW11-BE: Opportunity details, views and direct create (#780)

Board and cards come from WF-05 (`entityType=Opportunity`). Saved view counts for opportunities: `allOpen`, `slaAndHolds`, `mine`, `stalled3d`, `followUpsToday`, `won`, `lost`.

`GET api/crm/opportunities/{id}` · `Crm.Opportunities.View*`

```json
{
  "id": "o7...", "number": "O-2291", "service": "recruitment", "stageId": "o2", "rowVersion": "…",
  "origin": "QualifiedLead", "sourceLeadId": "l1...",
  "customer": { "id": "c1...", "name": "نورة الحربي", "maskedMobile": "05••••4567" },
  "contractingParty": { "customerId": "c1...", "name": "نورة الحربي" },
  "visaOwner": { "customerId": "c4...", "name": "فهد الحربي" },
  "estimatedValueSar": 16500.00,
  "qualificationAnswers": [{ "key": "nationality", "labelAr": "الجنسية", "valueLabel": "الفلبين" }],
  "leaseRenewal": null,
  "cvShares": [{ "id": "cs1...", "createdAtUtc": "…", "itemsCount": 5, "openedCount": 2, "selectedItemId": null, "expiresAtUtc": "…" }],
  "selection": null,
  "cvHold": null,
  "requestLink": null,
  "allowedActions": ["PresentOptions", "RecordSelection", "CreateRequest", "CloseLost"]
}
```

`origin`: `QualifiedLead | Direct | SpecialNamed | LeaseRenewal | OperationalIntegration`. `leaseRenewal`: `{ contractId, contractNumber, endsOn }` or null.

`POST api/crm/opportunities` (direct, SW-12) · `Crm.Opportunities.CreateDirect` · `X-Idempotency-Key`

```json
{ "customerId": "c1...", "service": "leasing", "branchId": "3f1c...", "ownerId": null,
  "contractingPartyCustomerId": null, "visaOwnerCustomerId": null,
  "answers": [{ "key": "duration", "value": "6m" }] }
```

If the answers fail the direct-opportunity gate (e.g. recruitment with `visaStatus = Pending`) → `422 Crm.Errors.DirectOpportunityNotQualified` with `data.suggestLead: true`; the frontend offers "create as lead in nurturing" (calls `POST leads/inquiries` with the same data).

## CRM-SW11-FE: Opportunities workspace (#780)

- Same board/table/drawer components as leads (shared from S4), `entityType=Opportunity`.
- Funnel bar: pipeline value (SAR), avg time to first CV, conversion per stage.
- Column names change with the service (from the API, never hard-coded).
- Won column shows a lock; drop on it → `requiredModal = WonLocked` → rollback + info modal ("Won يتسجل تلقائياً مع أول دفعة مؤكدة من المالية").
- Drawer tabs: journey (from the first lead day, convert arrow, return arrows), opportunity & customer details, requirements & options (CV share, selection, create request button from S7), tasks & plan.
- REQ chip next to the name when `requestRef` is set.

---

## CRM-CVSHARE-BE: Tracked CV sharing

**Table `crm.CrmCvShares`**: `Id`, `OpportunityId`, `TokenHash` (SHA-256 of a 128-bit random token), `ExpiresAtUtc`, `SharedItemIdsJson`, `OpenedCount`, `FirstOpenedAtUtc null`, `SelectedItemId null`, `SelectedAtUtc null`, `CreatedByUserId`, `IsRevoked`.

`GET api/crm/opportunities/{id}/cv-catalog?nationalityId=&professionId=&skipCount=&maxResultCount=` · `Crm.Opportunities.PresentOptions` — available CVs filtered by the answers; suppliers with a high return rate are excluded (threshold in settings).

`POST api/crm/opportunities/{id}/cv-shares` · `Crm.Opportunities.PresentOptions` · `X-Idempotency-Key`

```json
{ "itemIds": ["cv1", "cv2", "cv3"], "expiresInHours": 72 }
```

```json
{ "shareId": "cs1...", "url": "https://rawafdnajd.isnad.sa/cv/7Hk2...Qz", "expiresAtUtc": "…", "whatsappText": "…" }
```

The token is returned once (only the hash is stored). Creating a share moves the opportunity to PresentOptions (gateway) and never deletes older shares.

`POST api/crm/cv-shares/{shareId}/revoke` · `Crm.Opportunities.PresentOptions`

**Public endpoints** (anonymous, rate-limited per IP and per token, in `public-endpoint-baseline.txt`):

`GET api/public/crm/cv-shares/{token}`

```json
{ "status": "Available", "officeName": "…", "items": [{ "id": "cv1", "displayName": "M. Santos", "nationality": "الفلبين", "age": 29, "experienceYears": 4, "photoUrl": "…", "isAvailable": true }] }
```

`status`: `Available | Expired | Revoked | Invalid`. Only public catalog fields. A CV reserved for another customer (`ResumeStatusChangedEvent`) shows `isAvailable: false`.

`POST api/public/crm/cv-shares/{token}/select` — `{ "itemId": "cv2" }` → `200` or `409 Crm.Errors.CvNoLongerAvailable`.

Effects: first open and every select write a timeline entry and add score; select sends `CrmCvSelected { opportunityId, itemId }` to the owner's user group; KPI "time to first CVs" is stored on the opportunity.

## CRM-CVSHARE-FE: CV picker and public page

- Back-office: "عرض الخيارات" opens the picker (server-paged catalog, select up to 10), creates the share, shows the link with copy and "send on WhatsApp" (uses `whatsappText`); share history in the drawer with opened count; when a shared CV becomes unavailable, a "send 3 alternatives" button pre-selects 3 similar CVs.
- Public page in `customer_web` (route `/cv/:token`, tenant from the host): list of CV cards, select button, states Available / Expired / Revoked / Invalid / Unavailable item / loading / error.

---

## CRM-SW12-BE: Record or change the selection and the 24 h hold (#781)

`POST api/crm/opportunities/{id}/selection` · `Crm.Opportunities.RecordSelection`

```json
{ "itemId": "cv2", "source": "Rep", "notes": null, "rowVersion": "…" }
```

`source`: `Rep | CustomerLink`. Recording a selection does not reserve the worker in operations; it can change until a request or reservation exists (`Crm.Errors.SelectionLocked`). Recruitment: starts a `CvHold24h` timer (WF-02).

Job on hold expiry: move back to PresentOptions (arrow `return`, reason `CvHold24hExpired`), create an urgent task (`isUrgent: true`), send `CrmCvHoldExpired { opportunityId }`.

## CRM-SW12-FE: Selection and direct opportunity modals

- "تسجيل / تغيير الاختيار" modal with the info note that it does not reserve the worker.
- Red banner on the card and in the drawer when the hold expired.
- "+ فرصة مباشرة" modal: customer search (server, permission-aware), service, branch, owner (default me), contracting party / visa owner from household links, dynamic ADM-06 fields; on `DirectOpportunityNotQualified` show "تحويلها لعميل محتمل قيد الرعاية".

---

## CRM-SW13-BE: Close opportunity as Lost with offer snapshot (#784, modal D05)

`POST api/crm/opportunities/{id}/lost` · `Crm.Opportunities.CloseLost` · `X-Idempotency-Key`

```json
{
  "lossReasonId": "lr8...",
  "offerSnapshot": { "offeredOption": "عاملة فلبينية — باقة 6 شهور", "offeredOptionRefId": "pkg12", "offeredPriceSar": 18500.00, "offeredWaitingDays": null },
  "notes": null, "rowVersion": "…"
}
```

**Rules**
- Reason category `OpportunityLoss` only.
- The snapshot is required by the reason's `systemMapping`, never by its name: `Price` → `offeredOption` + `offeredPriceSar > 0`; `WaitingTime` → `offeredOption` + `offeredWaitingDays > 0`; others → snapshot ignored.
- Active request (G-03 statuses) → `422 Crm.Errors.ActiveRequestBlocksLoss` with `data.request { id, number, status }`.
- Stops the plan and pending tasks; never cancels a request or refunds a payment.

**Table `crm.CrmOfferSnapshots`** (insert only): `Id`, `OpportunityId`, `LossReasonId`, `SystemMapping`, `Service`, `OfferedOption`, `OfferedOptionRefId null`, `OfferedPriceSar null`, `OfferedWaitingDays null`, `NationalityId null`, `CapturedAtUtc`.

## CRM-SW13-FE: Lost modal

Reason select (OpportunityLoss), snapshot card that appears for `Price` / `WaitingTime` (option pre-filled from the shared offers or free text), two mandatory notes (plan stops; no request cancelled, no refund). If `transition-gates` says `hasActiveRequestBlocker`, show the blocker banner with the request link instead of the form.

---

## CRM-SW16-BE: Today (#789)

`GET api/crm/today` · `Crm.Today.View` — the signed-in user only

```json
{
  "kpis": { "newLeads": 6, "todayTasks": 11, "overdueTasks": 3, "slaAlerts": 4 },
  "newLeads": [ "LeadCardDto…" ],
  "todayTasks": [ "TaskDto… (nearest first)" ],
  "overdueTasks": [ "TaskDto… (oldest overdue first)" ],
  "slaAlerts": [ { "entityType": "Lead", "entityId": "l1...", "title": "نورة الحربي", "sla": { "status": "Escalated", "…": "…" } } ]
}
```

`slaAlerts` sorted Escalated before Warning. All SLA values come from WF-02; the client computes nothing. `GET api/crm/today/kpis` returns only `kpis` (used after an action to refresh the counters).

## CRM-SW16-FE: Today page (#789)

- Route `/crm/today`, default landing for users whose only CRM role is a sales role.
- Header: greeting, date in Riyadh time, refresh.
- 4 clickable KPI cards linked to their lists; inline actions: call (opens log contact), WhatsApp, complete (log contact for Call tasks), drawer.
- SLA alerts tab is read-only.
- Distinct empty state ("خلصت كل شغلك النهاردة!") and error state with retry.

---

## CRM-SW17-BE: Team activity log (#790)

**Source:** a read model over assignment logs, transition logs, contact attempts, task changes and notes (`crm.CrmActivityEntries`, written by the same handlers).

`GET api/crm/activity-log` · `Crm.ActivityLog.View` · `?employeeId=&branchId=&from=&to=&activityType=&service=&relatedRecordType=&search=&skipCount=&maxResultCount=`

```json
{ "items": [{ "id": "ac1...", "occurredAtUtc": "…", "employee": { "id": "u1...", "name": "سارة", "isActive": false },
  "activityType": "StageChanged", "service": "recruitment",
  "record": { "type": "Lead", "id": "l1...", "ref": "L-10422", "customerName": "نورة الحربي" },
  "before": { "stage": "قيد التواصل" }, "after": { "stage": "قيد الرعاية" }, "notes": null }], "totalCount": 812 }
```

`from <= to` (`Crm.Errors.InvalidDateRange`); max range 92 days. `GET api/crm/activity-log/employees?includeInactive=true` feeds the employee filter (includes former employees with history). Read-only: no write endpoint exists.

## CRM-SW17-FE: Control Tower and activity log (#790)

- Route `/crm/control-tower` (`Crm.ControlTower.View`). Tab 1: Leads/Opportunities switch, Stage × Rep heatmap from `control-tower` (+ Unassigned column), capacity cards (open/cap, SLA %, avg first response), click a cell → drill-down list (`columns/{stageId}/cards?ownerId=`) with Journey and Reassign.
- Tab 2: activity log table, server search, filters (employee incl. inactive, branch, date range, type, service, record type), applies query params from RPT-02 links with a banner, detail drawer with before → after and permission-aware links.
