# Sprint 2: محرك الـ Workflow

**الهدف.** الـ `Alasi.Workflow` الموجود يشغّل الـ 3 CRM pipelines بمراحل مقفولة (locked stages)، وتايمرات SLA ماشية على ساعات العمل، وقواعد توزيع، وgateway واحد كل تغيير stage لازم يعدي منه.

**ملفات المصدر:** `Cycle-02/02-WF-01-to-05-...md`، `Cycle-02/UI-Brief-Workflow-Designer.md`، `00-Master-Architecture` (17 status، 58 action).
**الـ Business docs:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (review) بتوصف مراحل الـ lead والـ opportunity؛ تفاصيل الـ SLA والـ gateway اللي تحت تعتبر "في ملف الديزاين بس".

| التاسك | النوع | الأولوية | النقط | بيعتمد على |
|---|---|---|---|---|
| CRM-WF01-BE | BE | Urgent | 8 | CRM-ADM02-BE |
| CRM-WF01-FE | FE | High | 8 | CRM-WF01-BE |
| CRM-WF02-BE | BE | Urgent | 8 | CRM-WF01-BE, ADM-05 (خلصت) |
| CRM-WF02-FE | FE | Medium | 3 | CRM-WF02-BE |
| CRM-WF03-BE | BE | Urgent | 8 | CRM-WF01-BE |
| CRM-WF03-FE | FE | High | 5 | CRM-WF03-BE |
| CRM-WF04-BE | BE | Urgent | 8 | CRM-WF01-BE, CRM-WF02-BE |
| CRM-WF-LIVE-FE | FE | Low | 2 | CRM-WF01-FE, CRM-WF05-BE-JOURNEY (S3) |
| CRM-S2-QA | QA | High | 5 | كل اللي فوق |

---

## CRM-WF01-BE: 3 pipelines، ومراحل قياسية، وtemplates افتراضية

**المطلوب.** نوسّع `dbo.CoreServiceFlowStages` ونعمل seed لـ template واحد لكل pipeline وخدمة.

**Columns جديدة على `CoreServiceFlowStages`**

| Column | النوع | ملاحظات |
|---|---|---|
| `CrmStandardStage` | int null | من 1 لـ 10، الكود الثابت اللي التقارير بتجمّع عليه |
| `IsSystemLocked` | bit | مينفعش تتمسح أو تتقفل |
| `IsSystemTransitionOnly` | bit | الـ system actor بس اللي يقدر يدخلها (Won) |
| `RequiresLossReason` | bit | مراحل Lost / Closed |
| `WarnAfterMinutes`, `EscalateAfterMinutes` | int null | بيستخدمهم WF-02 |
| `UseWorkingHoursCalendar` | bit | الافتراضي 1 |
| `EscalateToRoleCode` | nvarchar(64) null | مثلاً `CRM_SALES_SUP` |
| `AllowAutoReassignOnEscalate` | bit | مسموح بس على `New` بتاعة الـ lead |

`AlasiModuleEntities`: `CrmLead = 6`، `CrmOpportunity = 7`، `CrmPrivateOpportunity = 8`. الـ flows التشغيلية (Recruitment، LaborLeasing، SponsorshipTransfer) مش هنلمسها.

**المراحل المقفولة:** الـ Lead: `New`، `Qualified`، `Closed`؛ الـ Opportunity: `New`، `RequestCreated`، `Won` (`IsSystemTransitionOnly`)، `Lost`.

**الـ statuses القياسية (أكواد الـ seed):** `CRM_LEAD_NEW`، `CRM_LEAD_CONTACTING`، `CRM_LEAD_NO_ANSWER`، `CRM_LEAD_NURTURING`، `CRM_LEAD_QUALIFIED`، `CRM_LEAD_CLOSED`، `CRM_OPP_NEW`، `CRM_OPP_PRESENT_OPTIONS`، `CRM_OPP_CHOICE`، `CRM_OPP_REQUEST_CREATED`، `CRM_OPP_WON`، `CRM_OPP_LOST`، `CRM_PRIV_NEW`، `CRM_PRIV_SEARCHING`، `CRM_PRIV_OFFERED`، `CRM_PRIV_REQUEST_CREATED`، `CRM_PRIV_LOST` (17 في المجموع).

**الـ Contract**

`GET api/workflow/service-flow-designer/crm/{entity}/{service}` · `Crm.WorkflowDesigner.Manage`
`entity`: `lead | opportunity | private-opportunity`؛ `service`: `recruitment | leasing | transfer`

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

`PUT api/workflow/service-flow-designer/crm/{entity}/{service}/draft` · `Crm.WorkflowDesigner.Manage` — الـ body: نفس الشكل من غير ids للمراحل الجديدة؛ بيحفظ draft.

`POST api/workflow/service-flow-designer/crm/{entity}/{service}/publish` · `Crm.WorkflowDesigner.Manage`

الـ Response `200 { "version": 4 }` أو `422`:

```json
{ "error": { "code": "Crm.Errors.FlowInvalid", "data": { "issues": [
  { "code": "LockedStageMissing", "stageCode": "CRM_OPP_WON" },
  { "code": "StageUnreachable", "stageId": "s7" },
  { "code": "StandardStageMissing", "stageId": "s5" },
  { "code": "WonMustBeSystemOnly", "stageId": "s9" }
] } } }
```

`POST api/workflow/service-flow-designer/crm/reset` · `Crm.WorkflowDesigner.Manage` — الـ body `{ "entity": "lead", "service": "recruitment" }`؛ بيرجّع الـ template الافتراضي كـ draft جديد.

**القواعد**
- الـ Validator (`FlowDefinitionValidator`): كل المراحل المقفولة موجودة؛ كل stage شغالة ليها `CrmStandardStage`؛ كل stage ينفع نوصلها من `New` (BFS)؛ `Won` عليها `IsSystemTransitionOnly`.
- الـ Versioning لقدام بس: الـ version الجديدة بتتطبق على الـ records الجديدة بس؛ الـ records المفتوحة بتفضل في الـ stage بتاعتها؛ والـ records المقفولة عمرها ما تتغير.

**شروط القبول**
- الـ seed بيعمل 9 templates (3 entities × 3 services) لكل tenant لما الـ CRM يتفعل.
- الـ publish من غير `Won` أو مع stage مينفعش نوصلها بيرجع `422` بأكواد الـ issues المطابقة.

---

## CRM-WF01-FE: CRM mode في الـ workflow designer الموجود

**المطلوب.** نوسّع الـ designer الحالي (dot grid، وcolumns مترقمة، وأسهم Bézier) بـ: سويتش للـ pipeline (Leads / Opportunities / Private)، وسويتش للخدمة، وbadge قفل على المراحل المقفولة، والكروت المقفولة تبقى dashed، وأيقونات التايمر والتحذير، وليستة الـ issues بتاعة الـ publish (تدوس على issue يعمل focus على الـ stage).

**الـ Inspector drawer** (تدوس على stage): الـ guards قبل، والـ modals أثناء، والـ automations بعد (بتتقري من `actions`)، واختيار الـ standard stage، وحقول الـ SLA (من CRM-WF02-FE).

**شروط القبول**
- المراحل المقفولة مينفعش تتمسح أو تتقفل من الـ UI.
- الـ `422` الراجع من الـ publish بيعرض كل issue بالعربي والإنجليزي والـ stage متعلّم عليها.

---

## CRM-WF02-BE: تايمرات الـ SLA على ساعات العمل (AlertThenEscalate)

**المطلوب.** نضيف `StatusTimeoutBehavior.AlertThenEscalate = 3`، وجدولين، وworker.

**جدول `crm.CrmSlaTimerInstances`**

| Column | النوع | ملاحظات |
|---|---|---|
| `Id` | guid | |
| `EntityType`, `EntityId` | int, guid | lead أو opportunity |
| `StageId` | guid | |
| `TimerKind` | int | `FirstResponse=1, StageDwell=2, CvHold24h=3, OperationalStuck=4` |
| `StartedAtUtc`, `WarnAtUtc`, `EscalateAtUtc` | datetime2 | بتتحسب مرة واحدة بـ `CrmWorkingTimeCalculator` |
| `Status` | int | `Running=1, Warned=2, Escalated=3, Stopped=4, Completed=5` |
| `SettingsSnapshotJson` | nvarchar(max) | الدقايق والـ calendar اللي اتستخدموا (D-04) |
| `RowVersion` | rowversion | |

**جدول `crm.CrmSlaMissLogs`** (insert بس): `Id`، `TimerInstanceId`، `EntityType`، `EntityId`، `OwnerId`، `Level (Warn|Escalate)`، `OccurredAtUtc`، `AutoReassignedToId null`.

**الـ Worker `CrmSlaTimerWorker`.** بيشتغل كل دقيقة تحت `IDistributedJobLock`. لكل تايمر وقته جه: Warn → نبعت notification للـ owner؛ Escalate → نبعت notification لـ `EscalateToRoleCode` في الفرع، ونكتب miss log، ولو `AllowAutoReassignOnEscalate` والـ stage هي `New` بتاعة الـ lead، نعمل reassign عن طريق WF-03 (نفس قواعد الـ reassign اليدوي، والسبب `SlaAutoReassign`). عمره ما يقفل أو يلغي record.

**الـ Contract (قراءة، بتستخدمه الكروت وToday)** — كل card DTO شايل:

```json
"sla": { "status": "Warning", "warningDeadlineUtc": "2026-12-26T10:30:00Z", "escalationDeadlineUtc": "2026-12-26T11:00:00Z", "timerKind": "FirstResponse" }
```

`status`: `None | OnTrack | Warning | Escalated | Paused` (برة ساعات العمل).

**الـ SignalR:** `CrmSlaChanged { entityType, entityId, status }` للـ branch group.

**شروط القبول**
- lead اتعمل يوم الخميس الساعة 16:50 بـ warn بعد 30 دقيقة وcalendar بيخلص 17:00 بيعمل warn يوم الأحد الساعة 08:20.
- تغيير إعدادات التايمر مبيحركش `WarnAtUtc` بتاع التايمرات الشغالة.
- اتنين worker instances عمرهم ما يعالجوا نفس التايمر مرتين.

---

## CRM-WF02-FE: تاب الـ SLA في الـ designer

حقول الـ SLA بتاعة الـ stage في الـ inspector (`WarnAfterMinutes`، `EscalateAfterMinutes`، سويتش ساعات العمل، الـ role اللي بنصعّد ليه، وسويتش الـ auto-reassign اللي بيظهر بس على `New` بتاعة الـ lead). الـ Validation: escalate > warn > 0. بيتحفظوا مع الـ draft.

---

## CRM-WF03-BE: فرق المبيعات وقواعد توزيع الـ leads

**الجداول (في `Alasi.Crm`)**

| الجدول | الـ columns الأساسية |
|---|---|
| `CrmSalesTeams` | `Id`, `Name`, `BranchId`, `SupervisorUserId`, `IsActive` |
| `CrmSalesTeamMembers` | `TeamId`, `UserId`, `MaxOpenLeadsCap` (int، من 1 لـ 500), `IsActive` |
| `CrmLeadDistributionSettings` | `PreferLastOwnerForReturningCustomer` (bit), `DefaultStrategy` (`RoundRobin=1, LowestOpenLoad=2`) — row واحد لكل tenant |
| `CrmDistributionRules` | `Id`, `PriorityOrder` (unique لكل tenant), `Name`, `BranchId null`, `NationalityId null`, `LanguageCode null`, `SourceCode null`, `CampaignKey null`, `Service null`, `TargetTeamId`, `Strategy`, `IsActive` |
| `CrmRoundRobinCursors` | `TeamId`, `LastUserId`, `RowVersion` (بيتقري بـ `UPDLOCK`) |

**الـ Contract**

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

الـ body بتاع الفريق:

```json
{ "name": "فريق الرياض 1", "branchId": "3f1c...", "supervisorUserId": "u9...",
  "members": [{ "userId": "u1...", "maxOpenLeadsCap": 40 }, { "userId": "u2...", "maxOpenLeadsCap": 30 }] }
```

الـ body بتاع القاعدة:

```json
{ "name": "عملاء الفلبين من ميتا", "branchId": null, "nationalityId": "ph...", "languageCode": null,
  "sourceCode": "META", "campaignKey": null, "service": "recruitment", "targetTeamId": "t1...", "strategy": "LowestOpenLoad", "isActive": true }
```

الـ body بتاع الترتيب: `{ "ruleIds": ["r3", "r1", "r2"] }` (الـ index = الأولوية).

**الأخطاء:** `Crm.Errors.TeamHasActiveRules` (409، لما نقفل أو نمسح فريق مستخدم في قاعدة شغالة)، `Crm.Errors.MemberNotInBranch` (400)، `Crm.Errors.DuplicatePriorityOrder` (409).

---

## CRM-WF03-FE: تاب قواعد التوزيع وصفحة فرق المبيعات

- تاب في الـ designer اسمه "Distribution Rules": ليستة ينفع تترتب (اسحب عشان تغيّر الترتيب → `PUT order`)، وdrawer للإضافة والتعديل، واختيار الـ strategy، وسويتش `PreferLastOwnerForReturningCustomer`.
- صفحة إعدادات "Sales teams" (menu entry جديد تحت إعدادات الـ CRM، `Crm.SalesTeams.View`): ليستة الفرق، والأعضاء مع الـ cap بتاعهم، والقفل مع رسالة `TeamHasActiveRules`.
- الـ User pickers بتدوّر على السيرفر (مفيش client-side filtering لليستات الكبيرة).

---

## CRM-WF04-BE: الـ Transition gateway والـ status log

**المطلوب.** `ICrmStageTransitionService.TransitionAsync(request, actorKind)` هو الكود الوحيد اللي بيغيّر stage في الـ CRM. الـ HTTP controllers دايماً بتبعت `ActorKind.User`؛ و`FinancePaymentSync` بس هو اللي بيبعت `ActorKind.Finance`؛ والـ engine والـ workers بيبعتوا `ActorKind.CrmEngine` / `System`.

**الـ Checks، بالترتيب، في transaction واحدة (fail closed):**
1. الـ stage الهدف موجودة، وشغالة، وتابعة لنفس الـ entity والـ service flow version بتاعة الـ record.
2. الزوج (الحالية → الهدف) موجود في `CoreServiceFlowAvailableSteps` (G-GRAPH).
3. الهدف عليها `IsSystemTransitionOnly` والـ actor هو `User` → `Crm.Errors.WonStageIsSystemOnly` (G-SYS-WON).
4. الهدف عليها `RequiresLossReason` → لازم يبقى فيه loss reason من الـ category الصح (`LeadClosure` للـ leads، `OpportunityLoss` للـ opportunities)؛ ولو الـ system mapping هو `Price` / `WaitingTime` لازم يبقى فيه الـ offer snapshot (G-LOSS-CAT).
5. الهدف هو Lost وفيه request شغال مربوط → `Crm.Errors.ActiveRequestBlocksLoss` (G-REQ-BLOCK؛ الـ statuses من G-03).
6. الهدف هو Qualified → كل حقول ADM-06 المطلوبة متملية؛ والـ recruitment محتاج `VisaStatus != Pending` (G-QUAL، G-VISA).
7. الـ `RowVersion` مطابق (G-CONC).
بعد كده: نكتب `crm.CrmStatusTransitionLogs`، نوقف/نشغّل تايمرات WF-02، ونطلع `CrmEntityStageChangedDomainEvent`.

**جدول `crm.CrmStatusTransitionLogs`** (insert بس): `Id`، `EntityType`، `EntityId`، `RelatedEntityId null` (الربط بين الـ lead والـ opportunity)، `FromStageId null`، `ToStageId`، `ActorKind`، `ActorUserId null`، `Reason null`، `LossReasonId null`، `ArrowType` (`Normal=1, Convert=2, Return=3, System=4`)، `OccurredAtUtc`، `CorrelationId`.

**الـ Gate result model** (بيستخدمه GET-3 والـ 422 body في S3):

```json
{ "gate": "G-QUAL", "code": "Crm.Errors.QualificationIncomplete", "missingFields": ["nationality", "visaStatus"] }
```

**شروط القبول**
- call من user لـ Won بيرجع `422 WonStageIsSystemOnly`؛ والـ Finance actor بينجح.
- كل check ليه unit test بيثبت إن الـ input الغلط بيترفض.
- الـ log row وتغيير التايمر بيحصلوا في نفس الـ transaction بتاعة تغيير الـ stage.

---

## CRM-WF-LIVE-FE: الحمل الحي وتتبع رحلة العميل في الـ designer

سويتش "show requests and staff" (العدد لكل stage + صور الـ owners، من الـ board summary) وسويتش "trace a customer journey" (بحث عن عميل → نلوّن المسار من `GET /journey`). أولوية منخفضة؛ ممكن تتنقل لـ S3.

---

## CRM-S2-QA

- حالات الـ validation بتاعة الـ publish، والـ versioning لقدام بس (الـ record المفتوح بيفضل في الـ stage بتاعته بعد الـ publish).
- توقيت الـ SLA على مدار ويك إند وإجازة رسمية.
- ترتيب قواعد التوزيع، والـ guard بتاع قفل الفريق.
- الـ Gateway: كل gate، وكمان الـ concurrency `409`.
