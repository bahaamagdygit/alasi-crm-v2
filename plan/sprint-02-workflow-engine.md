# Sprint 2: Workflow engine

**Goal.** The existing `Alasi.Workflow` runs the 3 CRM pipelines with locked stages, SLA timers on working hours, distribution rules, and one gateway that every stage change goes through.

**Source files:** `Cycle-02/02-WF-01-to-05-...md`, `Cycle-02/UI-Brief-Workflow-Designer.md`, `00-Master-Architecture` (17 statuses, 58 actions).
**Business docs:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (review) describes the lead and opportunity stages; the SLA and gateway details below are "design file only".

| Task | Type | Priority | Points | Depends on |
|---|---|---|---|---|
| CRM-WF01-BE | BE | Urgent | 8 | CRM-ADM02-BE |
| CRM-WF01-FE | FE | High | 8 | CRM-WF01-BE |
| CRM-WF02-BE | BE | Urgent | 8 | CRM-WF01-BE, ADM-05 (done) |
| CRM-WF02-FE | FE | Medium | 3 | CRM-WF02-BE |
| CRM-WF03-BE | BE | Urgent | 8 | CRM-WF01-BE |
| CRM-WF03-FE | FE | High | 5 | CRM-WF03-BE |
| CRM-WF04-BE | BE | Urgent | 8 | CRM-WF01-BE, CRM-WF02-BE |
| CRM-WF-LIVE-FE | FE | Low | 2 | CRM-WF01-FE, CRM-WF05-BE-JOURNEY (S3) |
| CRM-S2-QA | QA | High | 5 | all above |

---

## CRM-WF01-BE: 3 pipelines, standard stages and default templates

**What.** Extend `dbo.CoreServiceFlowStages` and seed one template per pipeline and service.

**New columns on `CoreServiceFlowStages`**

| Column | Type | Notes |
|---|---|---|
| `CrmStandardStage` | int null | 1..10, the fixed code reports group by |
| `IsSystemLocked` | bit | cannot be deleted or disabled |
| `IsSystemTransitionOnly` | bit | only a system actor can enter it (Won) |
| `RequiresLossReason` | bit | Lost / Closed stages |
| `WarnAfterMinutes`, `EscalateAfterMinutes` | int null | used by WF-02 |
| `UseWorkingHoursCalendar` | bit | default 1 |
| `EscalateToRoleCode` | nvarchar(64) null | e.g. `CRM_SALES_SUP` |
| `AllowAutoReassignOnEscalate` | bit | allowed only on lead `New` |

`AlasiModuleEntities`: `CrmLead = 6`, `CrmOpportunity = 7`, `CrmPrivateOpportunity = 8`. Operational flows (Recruitment, LaborLeasing, SponsorshipTransfer) are not touched.

**Locked stages:** Lead `New`, `Qualified`, `Closed`; Opportunity `New`, `RequestCreated`, `Won` (`IsSystemTransitionOnly`), `Lost`.

**Standard statuses (seed codes):** `CRM_LEAD_NEW`, `CRM_LEAD_CONTACTING`, `CRM_LEAD_NO_ANSWER`, `CRM_LEAD_NURTURING`, `CRM_LEAD_QUALIFIED`, `CRM_LEAD_CLOSED`, `CRM_OPP_NEW`, `CRM_OPP_PRESENT_OPTIONS`, `CRM_OPP_CHOICE`, `CRM_OPP_REQUEST_CREATED`, `CRM_OPP_WON`, `CRM_OPP_LOST`, `CRM_PRIV_NEW`, `CRM_PRIV_SEARCHING`, `CRM_PRIV_OFFERED`, `CRM_PRIV_REQUEST_CREATED`, `CRM_PRIV_LOST` (17 in total).

**Contract**

`GET api/workflow/service-flow-designer/crm/{entity}/{service}` · `Crm.WorkflowDesigner.Manage`
`entity`: `lead | opportunity | private-opportunity`; `service`: `recruitment | leasing | transfer`

```json
{
  "flowId": "a1...", "version": 3, "status": "Published",
  "stages": [
    {
      "id": "s1", "code": "CRM_LEAD_NEW", "nameAr": "جديد", "nameEn": "New", "column": 1,
      "crmStandardStage": 1, "isSystemLocked": true, "isSystemTransitionOnly": false,
      "requiresLossReason": false, "isActive": true,
      "sla": { "warnAfterMinutes": 30, "escalateAfterMinutes": 60, "useWorkingHoursCalendar": true, "escalateToRoleCode": "CRM_SALES_SUP", "allowAutoReassignOnEscalate": true },
      "actions": { "guards": ["G-PERM"], "modals": [], "automations": ["A01", "A03"] }
    }
  ],
  "transitions": [{ "fromStageId": "s1", "toStageId": "s2" }]
}
```

`PUT api/workflow/service-flow-designer/crm/{entity}/{service}/draft` · `Crm.WorkflowDesigner.Manage` — body: same shape without ids for new stages; saves a draft.

`POST api/workflow/service-flow-designer/crm/{entity}/{service}/publish` · `Crm.WorkflowDesigner.Manage`

Response `200 { "version": 4 }` or `422`:

```json
{ "error": { "code": "Crm.Errors.FlowInvalid", "data": { "issues": [
  { "code": "LockedStageMissing", "stageCode": "CRM_OPP_WON" },
  { "code": "StageUnreachable", "stageId": "s7" },
  { "code": "StandardStageMissing", "stageId": "s5" },
  { "code": "WonMustBeSystemOnly", "stageId": "s9" }
] } } }
```

`POST api/workflow/service-flow-designer/crm/reset` · `Crm.WorkflowDesigner.Manage` — body `{ "entity": "lead", "service": "recruitment" }`; restores the default template as a new draft.

**Rules**
- Validator (`FlowDefinitionValidator`): all locked stages present; every active stage has a `CrmStandardStage`; every stage reachable from `New` (BFS); `Won` has `IsSystemTransitionOnly`.
- Forward-only versioning: a new version applies to new records only; open records keep their stage; closed records never change.

**Acceptance criteria**
- Seed creates 9 templates (3 entities × 3 services) per tenant when CRM is enabled.
- Publishing without `Won` or with an unreachable stage returns `422` with the matching issue codes.

---

## CRM-WF01-FE: CRM mode in the existing workflow designer

**What.** Extend the current designer (dot grid, numbered columns, Bézier arrows) with: pipeline switch (Leads / Opportunities / Private), service switch, lock badge on locked stages, disabled cards dashed, timer and warning icons, and the publish issue list (click an issue to focus the stage).

**Inspector drawer** (click a stage): before guards, during modals, after automations (read from `actions`), standard stage select, SLA fields (from CRM-WF02-FE).

**Acceptance criteria**
- Locked stages cannot be deleted or disabled in the UI.
- A `422` from publish shows each issue in Arabic and English with the stage highlighted.

---

## CRM-WF02-BE: SLA timers on working hours (AlertThenEscalate)

**What.** Add `StatusTimeoutBehavior.AlertThenEscalate = 3`, two tables and a worker.

**Table `crm.CrmSlaTimerInstances`**

| Column | Type | Notes |
|---|---|---|
| `Id` | guid | |
| `EntityType`, `EntityId` | int, guid | lead or opportunity |
| `StageId` | guid | |
| `TimerKind` | int | `FirstResponse=1, StageDwell=2, CvHold24h=3, OperationalStuck=4` |
| `StartedAtUtc`, `WarnAtUtc`, `EscalateAtUtc` | datetime2 | computed once with `CrmWorkingTimeCalculator` |
| `Status` | int | `Running=1, Warned=2, Escalated=3, Stopped=4, Completed=5` |
| `SettingsSnapshotJson` | nvarchar(max) | the minutes and calendar used (D-04) |
| `RowVersion` | rowversion | |

**Table `crm.CrmSlaMissLogs`** (insert only): `Id`, `TimerInstanceId`, `EntityType`, `EntityId`, `OwnerId`, `Level (Warn|Escalate)`, `OccurredAtUtc`, `AutoReassignedToId null`.

**Worker `CrmSlaTimerWorker`.** Runs every minute under `IDistributedJobLock`. For each due timer: Warn → notify owner; Escalate → notify `EscalateToRoleCode` in the branch, write a miss log, and if `AllowAutoReassignOnEscalate` and the stage is lead `New`, reassign through WF-03 (same rules as a manual reassign, reason `SlaAutoReassign`). It never closes or cancels a record.

**Contract (read, used by cards and Today)** — every card DTO carries:

```json
"sla": { "status": "Warning", "warningDeadlineUtc": "2026-12-26T10:30:00Z", "escalationDeadlineUtc": "2026-12-26T11:00:00Z", "timerKind": "FirstResponse" }
```

`status`: `None | OnTrack | Warning | Escalated | Paused` (outside working hours).

**SignalR:** `CrmSlaChanged { entityType, entityId, status }` to the branch group.

**Acceptance criteria**
- A lead created Thursday 16:50 with a 30 min warn and a calendar ending 17:00 warns on Sunday 08:20.
- Changing timer settings does not move `WarnAtUtc` of running timers.
- Two worker instances never process the same timer twice.

---

## CRM-WF02-FE: SLA tab in the designer

Stage SLA fields in the inspector (`WarnAfterMinutes`, `EscalateAfterMinutes`, working-hours toggle, escalate-to role, auto-reassign toggle shown only on lead `New`). Validation: escalate > warn > 0. Saved with the draft.

---

## CRM-WF03-BE: Sales teams and lead distribution rules

**Tables (in `Alasi.Crm`)**

| Table | Main columns |
|---|---|
| `CrmSalesTeams` | `Id`, `Name`, `BranchId`, `SupervisorUserId`, `IsActive` |
| `CrmSalesTeamMembers` | `TeamId`, `UserId`, `MaxOpenLeadsCap` (int, 1..500), `IsActive` |
| `CrmLeadDistributionSettings` | `PreferLastOwnerForReturningCustomer` (bit), `DefaultStrategy` (`RoundRobin=1, LowestOpenLoad=2`) — one row per tenant |
| `CrmDistributionRules` | `Id`, `PriorityOrder` (unique per tenant), `Name`, `BranchId null`, `NationalityId null`, `LanguageCode null`, `SourceCode null`, `CampaignKey null`, `Service null`, `TargetTeamId`, `Strategy`, `IsActive` |
| `CrmRoundRobinCursors` | `TeamId`, `LastUserId`, `RowVersion` (read with `UPDLOCK`) |

**Contract**

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/sales-teams` | `Crm.SalesTeams.View` |
| POST / PUT | `api/crm/sales-teams`, `api/crm/sales-teams/{id}` | `Crm.SalesTeams.Manage` |
| POST | `api/crm/sales-teams/{id}/deactivate` | `Crm.SalesTeams.Manage` |
| GET / PUT | `api/crm/distribution-settings` | `Crm.DistributionRules.View` / `.Edit` |
| GET | `api/crm/distribution-rules` | `Crm.DistributionRules.View` |
| POST | `api/crm/distribution-rules` | `Crm.DistributionRules.Create` |
| PUT | `api/crm/distribution-rules/{id}` | `Crm.DistributionRules.Edit` |
| DELETE | `api/crm/distribution-rules/{id}` | `Crm.DistributionRules.Delete` |
| PUT | `api/crm/distribution-rules/order` | `Crm.DistributionRules.Edit` |

Team body:

```json
{ "name": "فريق الرياض 1", "branchId": "3f1c...", "supervisorUserId": "u9...",
  "members": [{ "userId": "u1...", "maxOpenLeadsCap": 40 }, { "userId": "u2...", "maxOpenLeadsCap": 30 }] }
```

Rule body:

```json
{ "name": "عملاء الفلبين من ميتا", "branchId": null, "nationalityId": "ph...", "languageCode": null,
  "sourceCode": "META", "campaignKey": null, "service": "recruitment", "targetTeamId": "t1...", "strategy": "LowestOpenLoad", "isActive": true }
```

Order body: `{ "ruleIds": ["r3", "r1", "r2"] }` (index = priority).

**Errors:** `Crm.Errors.TeamHasActiveRules` (409, deactivating or deleting a team used by an active rule), `Crm.Errors.MemberNotInBranch` (400), `Crm.Errors.DuplicatePriorityOrder` (409).

---

## CRM-WF03-FE: Distribution rules tab and sales teams page

- Designer tab "Distribution Rules": sortable list (drag to reorder → `PUT order`), add/edit drawer, strategy select, `PreferLastOwnerForReturningCustomer` toggle.
- Settings page "Sales teams" (new menu entry under CRM settings, `Crm.SalesTeams.View`): team list, members with cap, deactivate with the `TeamHasActiveRules` message.
- User pickers search the server (no client-side filtering of large lists).

---

## CRM-WF04-BE: Transition gateway and status log

**What.** `ICrmStageTransitionService.TransitionAsync(request, actorKind)` is the only code that changes a CRM stage. HTTP controllers always pass `ActorKind.User`; only `FinancePaymentSync` passes `ActorKind.Finance`; the engine and workers pass `ActorKind.CrmEngine` / `System`.

**Checks, in order, in one transaction (fail closed):**
1. Target stage exists, is active, and belongs to the record's entity and service flow version.
2. The pair (current → target) is in `CoreServiceFlowAvailableSteps` (G-GRAPH).
3. Target is `IsSystemTransitionOnly` and actor is `User` → `Crm.Errors.WonStageIsSystemOnly` (G-SYS-WON).
4. Target `RequiresLossReason` → a loss reason of the right category (`LeadClosure` for leads, `OpportunityLoss` for opportunities) is present; for system mapping `Price` / `WaitingTime` the offer snapshot is present (G-LOSS-CAT).
5. Target is Lost and an active request is linked → `Crm.Errors.ActiveRequestBlocksLoss` (G-REQ-BLOCK; statuses from G-03).
6. Target is Qualified → all required ADM-06 fields filled; recruitment needs `VisaStatus != Pending` (G-QUAL, G-VISA).
7. `RowVersion` matches (G-CONC).
Then: write `crm.CrmStatusTransitionLogs`, stop/start WF-02 timers, raise `CrmEntityStageChangedDomainEvent`.

**Table `crm.CrmStatusTransitionLogs`** (insert only): `Id`, `EntityType`, `EntityId`, `RelatedEntityId null` (lead ↔ opportunity link), `FromStageId null`, `ToStageId`, `ActorKind`, `ActorUserId null`, `Reason null`, `LossReasonId null`, `ArrowType` (`Normal=1, Convert=2, Return=3, System=4`), `OccurredAtUtc`, `CorrelationId`.

**Gate result model** (used by GET-3 and the 422 body in S3):

```json
{ "gate": "G-QUAL", "code": "Crm.Errors.QualificationIncomplete", "missingFields": ["nationality", "visaStatus"] }
```

**Acceptance criteria**
- A user call to Won returns `422 WonStageIsSystemOnly`; a Finance actor succeeds.
- Each check has a unit test that the wrong input is rejected.
- The log row and the timer change happen in the same transaction as the stage change.

---

## CRM-WF-LIVE-FE: Live load and journey trace in the designer

Toggle "show requests and staff" (count per stage + owner avatars, from the board summary) and "trace a customer journey" (customer search → color the path from `GET /journey`). Low priority; can move to S3.

---

## CRM-S2-QA

- Publish validation cases, forward-only versioning (open record keeps its stage after a publish).
- SLA timing across a weekend and a public holiday.
- Distribution rule order, team deactivate guard.
- Gateway: every gate, plus concurrency `409`.
