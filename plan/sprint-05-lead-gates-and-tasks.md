# Sprint 5: Lead gates and tasks

**Goal.** The four lead actions (assign, qualify, nurture, close) work as quick gate modals from drag and drop or the drawer, qualify converts atomically to an opportunity, and one tasks panel serves every screen.

**Source files:** `Cycle-03/02-SW-07-10-...md`, `Cycle-04/02-SW-14-17-...md` (SW-14, SW-15).
**Business docs:** alasi-docs `services/crm/01-overview-and-status.md` (Visa Pending is a nurturing stage, not a loss) and `02-settings-and-permissions.md` (ADM-07 loss categories, ADM-09 limits: 3 attempts, 3 postpones, 180 working days) — both review; the code baseline agrees.

| Task | Plane | Type | Priority | Points | Depends on |
|---|---|---|---|---|---|
| CRM-SW07-BE | #773 | BE | High | 5 | CRM-ENG04-BE |
| CRM-SW07-FE | #773 | FE | High | 3 | CRM-SW07-BE, CRM-SW04-FE-DRAWER |
| CRM-SW08-BE | #774 | BE | Urgent | 8 | CRM-WF04-BE |
| CRM-SW08-FE | #774 | FE | Urgent | 5 | CRM-SW08-BE |
| CRM-SW09-BE | #775 | BE | High | 5 | CRM-SW08-BE |
| CRM-SW09-FE | #775 | FE | High | 3 | CRM-SW09-BE |
| CRM-SW10 | #776 | BE+FE | High | 5 | CRM-WF04-BE |
| CRM-SW14-BE | #786 | BE | Urgent | 5 | CRM-WF02-BE |
| CRM-SW14-15-FE | #786, #787 | FE | High | 8 | CRM-SW14-BE, CRM-SW15-BE, CRM-SW06-FE |
| CRM-SW15-BE | #787 | BE | Medium | 3 | CRM-SW14-BE |

---

## CRM-SW07-BE: Assign / reassign lead (#773, modal D07)

`GET api/crm/leads/{id}/eligible-owners` · `Crm.Leads.Reassign`

```json
{ "items": [{ "userId": "u2...", "name": "خالد", "openCount": 21, "cap": 40, "isOnShift": true }] }
```

Active reps in the lead's branch, current owner excluded, users on leave marked `isOnShift: false` (still selectable).

`POST api/crm/leads/{id}/assign` · `Crm.Leads.Reassign` · `X-Idempotency-Key`

```json
{ "newOwnerId": "u2...", "reason": "العميل يفضّل التعامل مع خالد", "expectedCurrentOwnerId": "u1...", "rowVersion": "…" }
```

**Rules:** moves the lead's open tasks only; does not reset SLA timers, attempt counter or the customer's primary owner; writes an assignment log; notifies the new owner.

**5 error states:** `Crm.Errors.NoEligibleOwners` (400), `Crm.Errors.OwnerNotEligible` (400, permission or branch changed), `Crm.Errors.LeadNotReassignable` (409, closed/converted), `403` permission, `Crm.Errors.StaleOwner` (409, `expectedCurrentOwnerId` differs → refresh).

## CRM-SW07-FE: Assign / reassign modal

Title "إسناد" when unassigned, "إعادة إسناد" otherwise; owner picker from `eligible-owners` (load shown); reason required; each of the 5 errors has its own message, `StaleOwner` offers "تحديث".

---

## CRM-SW08-BE: Qualify lead and atomic convert (#774, modal D02)

`GET api/crm/leads/{id}/qualification-form` · `Crm.Leads.Qualify`

```json
{
  "service": "recruitment",
  "fields": [
    { "key": "nationality", "labelAr": "الجنسية", "type": "Lookup", "lookup": "nationalities", "isRequired": true, "value": "ph", "isMissing": false, "filledBy": "CrmEngine" },
    { "key": "visaStatus", "labelAr": "حالة التأشيرة", "type": "Select", "options": ["Issued", "Pending"], "isRequired": true, "value": null, "isMissing": true }
  ],
  "visaOwnerCandidates": [{ "customerId": "c1...", "name": "نورة الحربي", "relation": "Self" }, { "customerId": "c4...", "name": "فهد الحربي", "relation": "Spouse" }],
  "rowVersion": "…"
}
```

`POST api/crm/leads/{id}/qualify` · `Crm.Leads.Qualify` · `X-Idempotency-Key`

```json
{
  "outcome": "Qualified",
  "answers": [{ "key": "visaStatus", "value": "Issued" }],
  "visaOwnerCustomerId": "c4...",
  "expectedVisaDate": null, "nextFollowUpAtUtc": null,
  "closureReasonId": null, "originalLeadId": null,
  "notes": null, "rowVersion": "…"
}
```

| `outcome` | Required | Result |
|---|---|---|
| `Qualified` | all required ADM-06 answers; recruitment `visaStatus != Pending` | lead → Closed `Converted`; new opportunity (inherits answers, visa owner, source, campaign, owner) in one transaction; log arrow `convert` |
| `VisaPending` (recruitment only) | `expectedVisaDate` future | Nurturing reason `VisaPending`; follow-up on that date, moved to the next working window on a holiday (date shown unchanged) |
| `InterestedNotNow` | `nextFollowUpAtUtc` future | Nurturing reason `InterestedNotNow` + task |
| `NotInterested` / `NotQualified` | `closureReasonId` (category `LeadClosure`) | close now; no ADM-06 check |
| `Duplicate` | `originalLeadId` ≠ this lead | opens a duplicate review (ENG-05); no merge |

Response:

```json
{ "lead": { "id": "l1...", "stageId": "s5", "rowVersion": "…" }, "opportunity": { "id": "o7...", "number": "O-2291", "stageId": "o1" }, "duplicateReviewId": null }
```

Errors: `Crm.Errors.QualificationIncomplete` (422 + `missingFields`), `Crm.Errors.VisaPendingCannotQualify` (422), `Crm.Errors.WrongLossCategory` (400), `Crm.Errors.LeadAlreadyConverted` (409).

**SignalR:** `CrmOpportunityCreated { opportunityId, sourceLeadId }`.

## CRM-SW08-FE: Delta qualification modal

- Opens from drag to "مؤهل ← فرصة" or the drawer button; loads `qualification-form`.
- Shows missing fields first (orange), pre-filled fields collapsed under "بيانات معبأة".
- Outcome segmented control; outcome-specific fields appear; visa owner select from `visaOwnerCandidates`.
- After `Qualified`: toast with a link to the new opportunity; card leaves the column; the journey shows the convert arrow.

---

## CRM-SW09-BE: Nurturing postpone and correct date (#775, modals D06)

**Table `crm.CrmNurturingStates`**: `LeadId` (PK), `Reason` (`NoAnswer, VisaPending, InterestedNotNow`), `StartedAtUtc`, `ExpectedVisaDate null`, `ReferenceDate`, `NextDueAtUtc`, `PostponeCount`, `MaxPostpones` (snapshot), `MaxWorkingDays` (snapshot, 180), `RowVersion`.

`POST api/crm/leads/{id}/nurturing/postpone` · `Crm.Leads.ManageNurturing`

```json
{ "newDueAtUtc": "2027-01-10T07:00:00Z", "reason": "العميل مسافر", "expectedVisaDate": null, "rowVersion": "…" }
```

`POST api/crm/leads/{id}/nurturing/correct-date` · `Crm.Leads.CorrectFollowUpDate`

```json
{ "correctedDueAtUtc": "2027-01-03T07:00:00Z", "reason": "تم إدخال التاريخ غلط", "rowVersion": "…" }
```

Response (both): `{ "postponeCount": 2, "maxPostpones": 3, "nextDueAtUtc": "…", "workingDaysElapsed": 44, "workingDaysRemaining": 136, "autoClosed": false }`.

**Rules**
- Postpone: `newDueAtUtc` > current due; count +1; reaching max closes the lead with system reason `Inactive` (`autoClosed: true`).
- Correct date: future and ≠ current due; count +0; reason required.
- Job `CrmNurturingAutoCloseJob` (daily): closes leads past 180 working days with reason `Inactive`.

## CRM-SW09-FE: Nurturing card and modals

Card in the drawer: reason, start date, expected visa date, working days elapsed/remaining bar, postpone counter `1 / 3`, note when the task date differs from the reference date (holiday). Postpone modal shows a warning when this is the last allowed postpone. Correct-date modal says the counter will not change and is visible only with `CorrectFollowUpDate`.

---

## CRM-SW10: Close lead (#776, gate G5)

**BE** `POST api/crm/leads/{id}/close` · `Crm.Leads.Close` · `X-Idempotency-Key`

```json
{ "closureReasonId": "lr3...", "notes": null, "rowVersion": "…" }
```

Reason must be category `LeadClosure` (`Crm.Errors.WrongLossCategory`). Stops the follow-up plan, cancels pending lead tasks, stops SLA timers, keeps contact history, does not touch the customer or other records. Closed leads are read-only (`Crm.Errors.LeadClosed` on any write).

`GET api/crm/loss-reasons?category=LeadClosure&isActive=true` (existing settings API) feeds the select.

**FE** modal from drag to "مغلق" or the drawer: reason select (LeadClosure only), notes, the mandatory warning banner ("قفل الـ Lead هيوقف خطة المتابعة ويلغي المهام المعلقة ويوقف مؤقتات الـ SLA، مع الاحتفاظ بسجل التواصل"), save disabled while sending.

---

## CRM-SW14-BE: Tasks API (#786)

**Table `crm.CrmTasks`**: `Id`, `CustomerId`, `LeadId null`, `OpportunityId null`, `Type` (`Call, Message, SendCvs, Visit, Other`), `Title nvarchar(200)`, `Notes nvarchar(1000) null`, `DueAtUtc`, `Status` (`Open, Done, Cancelled`; `Late` is computed), `IsUrgent`, `IsAutomatic`, `PlanInstanceId null`, `PlanStepNo null`, `AssigneeId`, `CompletedAtUtc null`, `CancelReason null`, `RowVersion`.

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/tasks?customerId=&leadId=&opportunityId=&assignee=me&status=&dueFrom=&dueTo=` | `Crm.Tasks.View` |
| POST | `api/crm/tasks` | `Crm.Tasks.Create` |
| PUT | `api/crm/tasks/{id}` (title, notes; manual only) | `Crm.Tasks.EditManual` |
| POST | `api/crm/tasks/{id}/reschedule` (manual only) | `Crm.Tasks.RescheduleManual` |
| POST | `api/crm/tasks/{id}/cancel` (manual only) | `Crm.Tasks.CancelManual` |
| POST | `api/crm/tasks/{id}/complete` | `Crm.Tasks.Complete` |
| POST | `api/crm/tasks/{id}/correct-date` (automatic only) | `Crm.Tasks.CorrectAutoDate` |

Task DTO:

```json
{ "id": "t1...", "type": "Call", "title": "اتصال متابعة", "notes": null, "dueAtUtc": "…", "status": "Late",
  "isUrgent": false, "isAutomatic": true, "plan": { "instanceId": "p1...", "stepNo": 2 },
  "assignee": { "id": "u1...", "name": "سارة" }, "related": { "leadId": "l1...", "opportunityId": null },
  "allowedActions": ["Complete", "CorrectDate"], "rowVersion": "…" }
```

Sorting: Open/Late first by nearest due; urgent highlighted. Reschedule and cancel need `reason`. Completing a `Call` task through this endpoint → `Crm.Errors.CallTaskRequiresContactLog` (it is completed by `POST contact-attempts` with `taskId`). Editing or rescheduling an automatic task → `Crm.Errors.AutomaticTaskLocked`.

## CRM-SW15-BE: Follow-up plan instance (#787)

`GET api/crm/follow-up-plans?leadId=|opportunityId=` · `Crm.Tasks.View`

```json
{ "items": [{ "instanceId": "p1...", "templateName": "متابعة عميل جديد", "trigger": "NewLead", "status": "Stopped", "stopReason": "LeadClosed",
  "steps": [{ "stepNo": 1, "type": "Call", "referenceDateUtc": "…", "scheduledDueAtUtc": "…", "taskId": "t1...", "status": "Done" }] }] }
```

`trigger`: `NewLead | ContactOutcome | Qualification | StageEntry`; `status`: `Active | Completed | Stopped`.

## CRM-SW14-15-FE: Shared tasks panel and plan panel

- `crm-tasks-panel` component in `PS/crm/src/lib/components/tasks/`, inputs: `customerId` / `leadId` / `opportunityId` / `mode='today'`. Used by Customer 360, lead drawer, opportunity drawer, Today.
- Add task form (type, title, due, notes); row actions from `allowedActions` only.
- Complete on a Call task opens `LogContactAttemptModal` with `taskId`; the task turns Done only after the log is saved.
- Reschedule / cancel modals with required reason; correct-date modal for automatic tasks (permission-gated).
- Plan panel under the tasks: template, trigger, status with stop reason, steps with reference date vs scheduled date.
