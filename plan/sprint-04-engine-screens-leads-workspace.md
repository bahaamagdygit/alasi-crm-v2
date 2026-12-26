# Sprint 4: Engine screens and leads workspace

**Goal.** Supervisors can resolve duplicates and restore set-aside events; sales reps work leads on one board/table with a drawer, add manual leads and log every call.

**Source files:** `Cycle-02/01-ENG-...md` (ENG-05), `Cycle-03/01-SW-04-06-...md`, `Cycle-03/UI-Brief-Leads-Workspace.md`.
**UI reference:** `ui-v2/leads.html` (board with foldable columns, grouped table, drawer).
**Existing code:** `PS/crm/src/lib/pages/leads/leads-list` and `lead-details`, `leads.service.ts` (mock mode). Extend them; do not build a second leads page.

| Task | Plane | Type | Priority | Points | Depends on |
|---|---|---|---|---|---|
| CRM-ENG05-BE | – | BE | High | 8 | CRM-ENG02-BE |
| CRM-ENG05-FE-DUP | – | FE | High | 5 | CRM-ENG05-BE |
| CRM-ENG05-FE-SETASIDE | – | FE | Medium | 3 | CRM-ENG05-BE |
| CRM-SW04-FE-BOARD | #767 | FE | Urgent | 8 | CRM-WF05-BE-BOARD, CRM-WF05-BE-GATES |
| CRM-SW04-FE-TABLE | #767 | FE | High | 5 | CRM-SW04-FE-BOARD, CRM-SW04-BE |
| CRM-SW04-FE-DRAWER | #767 | FE | High | 5 | CRM-WF05-BE-JOURNEY |
| CRM-SW04-BE | #767 | BE | High | 3 | CRM-WF05-BE-BOARD |
| CRM-SW05-FE | #768 | FE | High | 3 | CRM-ENG-INTAKE-BE |
| CRM-SW06-BE | #772 | BE | High | 5 | CRM-WF04-BE |
| CRM-SW06-FE | #772 | FE | High | 5 | CRM-SW06-BE |

---

## CRM-ENG05-BE: Duplicate review, set-aside and priority settings APIs

**Table `crm.CrmDuplicateReviewTasks`**: `Id`, `CandidateCustomerId`, `ExistingCustomerId`, `InboundEventId null`, `LeadId null`, `MatchKind` (`Phone, Name, PhoneAndName`), `Status` (`Open, Merged, HouseholdLinked, KeptSeparate`), `DecidedByUserId`, `DecidedAtUtc`, `MergeAuditJson` (for undo), `RowVersion`.

Existing routes `api/crm/leads/match-reviews` are kept and made real:

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/leads/match-reviews?status=Open&skipCount=&maxResultCount=` | `Crm.Leads.ResolveDuplicates` |
| GET | `api/crm/leads/match-reviews/{id}` | `Crm.Leads.ResolveDuplicates` |
| POST | `api/crm/leads/match-reviews/{id}/decision` | `Crm.Leads.ResolveDuplicates` |
| POST | `api/crm/leads/match-reviews/{id}/undo-merge` | `Crm.Leads.ResolveDuplicates` |

Details response (side-by-side):

```json
{
  "id": "d1...", "status": "Open", "matchKind": "Phone", "rowVersion": "…",
  "candidate": { "customerId": "c9...", "name": "نورة الحربي", "maskedMobile": "05••••4567", "identityNumber": null, "leadsCount": 1, "requestsCount": 0, "createdAtUtc": "…" },
  "existing":  { "customerId": "c1...", "name": "نوره الحربي", "maskedMobile": "05••••4567", "identityNumber": "10••••789", "leadsCount": 2, "requestsCount": 3, "createdAtUtc": "…" }
}
```

Decision body:

```json
{ "decision": "Merge", "primaryCustomerId": "c1...", "rowVersion": "…", "note": "نفس العميلة" }
```

`decision`: `Merge | HouseholdLink | KeepSeparate`. `HouseholdLink` also needs `relationType` (from SW-03). Merge moves leads, timeline and identities to the primary customer, writes an audit row, and can be undone within 30 days unless a request was created on the merged customer after the merge (`Crm.Errors.MergeUndoNotAllowed`). Waiting inbound events in `PendingBusinessDependency` continue automatically after the decision.

**Set-aside**

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/inbound-events/set-aside?reason=&from=&to=&skipCount=&maxResultCount=` | `Crm.SetAside.Manage` |
| POST | `api/crm/inbound-events/{id}/restore` | `Crm.SetAside.Manage` |

List item: `{ "id", "provider", "reason", "receivedAtUtc", "preview": { "name": "…", "maskedMobile": "…", "textSnippet": "first 80 chars" } }`. Restore = set `Pending` with a flag that skips the clean step, then replay. Restoring an event older than 90 days → `Crm.Errors.EventExpired`.

**Priority settings**

`GET / PUT api/crm/priority-settings` · `Crm.PrioritySettings.Manage`

```json
{
  "highPriorityThreshold": 50,
  "rules": [{ "code": "ReturningCustomer", "points": 30, "isActive": true }, { "code": "VisaIssued", "points": 25, "isActive": true }],
  "spamKeywords": ["test", "تجربة"],
  "rapidDuplicateWindowMinutes": 10
}
```

Validation: points −50..100, threshold 1..200, window 1..1440. Changes apply to new events only.

---

## CRM-ENG05-FE-DUP: Duplicate review tab and modal

- Saved view "مراجعة التكرار" on the leads board opens the list; each row opens the side-by-side modal.
- Three buttons: Merge into primary (choose which side is primary), Link as household (relation select), Keep separate. Merge asks for confirmation and shows "can be undone for 30 days".
- After a decision the item disappears from the list and the view count updates.

## CRM-ENG05-FE-SETASIDE: Set-aside list and priority settings page

- Settings page "الأحداث المستبعدة" (`Crm.SetAside.Manage`): reason filter, date range, Restore & Replay with confirmation.
- Settings page "أولوية العملاء" (`Crm.PrioritySettings.Manage`): rule points, threshold, keyword chips, window.
- Both added to `menu.ts` under CRM settings with their permissions and labels in both locale parts.

---

## CRM-SW04-FE-BOARD: Leads board (#767)

**What.** Rebuild `leads-list` as the v2 board:
- Saved views bar from `savedViewCounts`; scope tabs from `access/me`.
- Funnel bar: one segment per column with count and SLA-late count; click filters to that stage.
- Compact/comfortable density toggle; service filter; search (server).
- Columns from `GET board` (never hard-coded); each column has its own sort and "load more" (`columns/{stageId}/cards`).
- Foldable columns, remembered per user in `localStorage` (wrapped in try/catch), default folded: Closed.
- Card (3 lines): checkbox, name, VIP/flag, value and score; service + inquiry, SLA side line (red/amber only when late), attempts `2/3`; owner avatar, next step or "بدون متابعة", quick actions (call, WhatsApp, task, move).
- Drag and drop: call `transition-gates`; if `requiredModal != None` open that modal; otherwise `PATCH stage` optimistically with an undo toast; on `422`/`409` roll back and show the backend message.
- Realtime: `CrmLeadCreated`, `CrmLeadAssigned`, `CrmSlaChanged`, `CrmEntityStageChanged` update the affected card and column summary without reloading the board.

**Acceptance criteria**
- No stage name or id in the frontend code.
- Dragging to an illegal column is impossible (`allowedTargetStageIds`).
- Scroll position kept when the drawer opens and closes.

## CRM-SW04-FE-TABLE: Stage-grouped table and bulk actions

- Same data and filters as the board; one collapsible group per stage (shares the fold state with the board), group header with count and SLA-late count.
- Columns: customer, service/inquiry, owner, SLA pill, attempts, source, created, next step.
- Bulk bar: Reassign (`Leads.BulkActions` + `Leads.Reassign`), Close (`Leads.BulkActions` + `Leads.Close`). Shows per-item failures from the response.
- Export Excel only when `canExport`.

## CRM-SW04-BE: Saved view counts and bulk lead actions

`POST api/crm/leads/bulk/reassign` · `Crm.Leads.BulkActions` + `Crm.Leads.Reassign` · `X-Idempotency-Key`

```json
{ "items": [{ "leadId": "l1...", "rowVersion": "…" }], "newOwnerId": "u2...", "reason": "توزيع أحمال" }
```

`POST api/crm/leads/bulk/close` · `Crm.Leads.BulkActions` + `Crm.Leads.Close` — `{ "items": […], "closureReasonId": "lr3...", "notes": null }`

Both return `{ "succeeded": [], "failed": [{ "id", "code" }] }`; max 200 items (`Crm.Errors.BulkLimitExceeded`). `GET api/crm/leads/export` (`Crm.Export`) returns the current filter as `.xlsx`, masked by the caller's permissions.

## CRM-SW04-FE-DRAWER: Lead slide-over drawer

Tabs:
1. **History: cards with arrows** — `GET journey`, vertical/horizontal toggle, dwell time, arrow colors (normal, convert, return orange, system grey).
2. **Overview & inquiry** — customer block (masked fields), source/campaign, inquiry summary, SLA and priority reasons, only the allowed transition buttons.
3. **Qualification & nurturing** — ADM-06 answers with missing fields highlighted; nurturing card when in Nurturing (S5).
4. **Tasks & timeline** — `crm-tasks-panel` (S5) and a link to Customer 360.
"Expand to full page" opens `lead-details` with the same tabs.

`GET api/crm/leads/{id}` (existing route) returns the drawer header data: card fields + `customer` details (masked) + `qualificationAnswers[]` + `nurturing` (or null) + `rowVersion`.

---

## CRM-SW05-FE: Manual lead form (#768)

- Modal from "+ إضافة Lead"; button "من واتساب" opens it pre-filled with source and channel WhatsApp.
- Fields and validation exactly as CRM-ENG-INTAKE-BE; mobile with country code; "search existing customers" calls `customer-matches` and lets the user pick one.
- No priority, status or SLA inputs.
- "Assign to me" checkbox appears only for `BranchVisit` / `WalkIn` and when the user is a rep in the selected branch.
- Branch auto-selected when the user has one branch.
- Save disabled while sending; form data kept on error; result message per `outcome` (5 texts, both languages).

---

## CRM-SW06-BE: Contact attempts (#772)

**Table `crm.CrmContactAttempts`**: `Id`, `CustomerId`, `LeadId null`, `TaskId null`, `Channel` (`PhoneCall, WhatsApp`), `Direction null` (`Incoming, Outgoing`), `ContactedAtUtc`, `Outcome` (`Contacted, NoAnswer, CallBackLater, WrongNumber`), `NextFollowUpAtUtc null`, `Notes nvarchar(1000) null`, `CreatedByUserId`, `IdempotencyKey`.

`POST api/crm/contact-attempts` · `Crm.Leads.LogContact` · `X-Idempotency-Key`

```json
{
  "customerId": "c1...", "leadId": "l1...", "taskId": null,
  "channel": "PhoneCall", "direction": "Outgoing",
  "contactedAtUtc": "2026-12-26T09:40:00Z",
  "outcome": "NoAnswer", "nextFollowUpAtUtc": "2026-12-27T07:00:00Z",
  "notes": null, "leadRowVersion": "…"
}
```

```json
{ "attemptId": "a1...", "lead": { "id": "l1...", "stageId": "s3", "contactAttempts": 3, "maxContactAttempts": 3, "movedToNurturing": true, "closed": false, "rowVersion": "…" } }
```

**Rules**
- `contactedAtUtc` ≤ now (server clock) else `Crm.Errors.ContactDateInFuture`.
- `direction` required when `channel = PhoneCall`.
- `Contacted`: lead goes to Contacting if it was New / No Answer; first-response timer stops; never auto-qualifies.
- `NoAnswer`: counter +1; below max → next attempt task at the ADM-09 interval; at max → move to Nurturing (reason `NoAnswer`), `nextFollowUpAtUtc` required (`Crm.Errors.NextFollowUpRequired`). Never closes.
- `CallBackLater`: `nextFollowUpAtUtc` required and in the future.
- `WrongNumber`: `notes` required; closes the lead with system reason `WrongContactData`; the customer's phone is not changed.
- Without `leadId` (from the customer file) only a timeline entry is written; no lead changes.
- With `taskId` (a Call task) the task is completed in the same transaction; the same task cannot log twice (`Crm.Errors.TaskAlreadyCompleted`).

## CRM-SW06-FE: Log contact modal (#772)

- Shared `LogContactAttemptModal` with two modes: from the customer file (related lead optional, not pre-selected) and from a lead card/drawer/Call task (customer and lead read-only, attempts bar `2/3`).
- Date-time defaults to now; the picker cannot select the future.
- Outcome-driven fields: next attempt date info (No Answer below max), Nurturing warning + required date (at max), required future date (Call back later), required notes + confirmation (Wrong number).
- After save: update the card from the response (stage, attempts) without reloading the board.
