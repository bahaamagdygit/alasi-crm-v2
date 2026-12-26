# CRM v2: خطة الـ sprints والعقود بين الـ backend والـ frontend

## الملخص (اقرا ده الأول)

**إيه اللي هيتبني.** باقي موديول الـ CRM، من لحظة ما الـ lead يوصل لحد ما العميل يعدّي فترة الضمان:

- Sprint 1: صلاحيات الـ CRM والـ 7 roles الافتراضية، وكمان التقاط الـ UTM/promo في موقع العميل والموبايل أبلكيشن.
- Sprint 2: الـ workflow engine للـ 3 pipelines بتوع الـ CRM: الـ stages، وتايمرات الـ SLA على ساعات العمل، وقواعد التوزيع، وبوابة الانتقال الآمنة.
- Sprint 3: محرك استقبال الـ leads (الـ raw queue، التنضيف، المطابقة، الـ scoring، التوزيع) والـ read APIs السريعة للـ kanban board.
- Sprint 4: شاشات إدارة المحرك (مراجعة التكرار، الـ set-aside، إعدادات الأولوية) ومساحة شغل الـ leads (board، table، drawer، lead يدوي، محاولات التواصل).
- Sprint 5: بوابات الـ lead (assign، qualify مع atomic convert، nurturing، close) وبانل المهام وخطة المتابعة المشتركة.
- Sprint 6: مساحة شغل الـ opportunities (مشاركة الـ CV، الاختيار، Won مقفول، Lost مع snapshot للعرض)، وصفحة Today والـ Control Tower مع سجل النشاط.
- Sprint 7: الربط مع طلبات إسناد والمالية (إنشاء طلب، ربط أوتوماتيك، مزامنة الدفع، الـ attribution، أحداث ما بعد التسليم) والـ WhatsApp bridge.
- Sprint 8: الحملات مع الـ ROAS، والـ win-back، والـ 22 إشعار بتوع الـ CRM.
- Sprint 9: ما بعد البيع (الـ check-ins، الـ survey العام، تجديد الإيجار، At Risk، الطلبات المتعطلة)، وتقريرين الـ CRM، وبوابة الـ go-live للـ pilot.

كل sprint مدته أسبوعين. كل ملف sprint فيه المهام بتاعته؛ وكل مهمة ليها ID، وأولوية، وتقدير، واعتماديات، والعقد بالظبط بين الـ backend والـ frontend (الـ routes، الصلاحيات، الـ JSON بتاع الـ request والـ response، الأخطاء، الأحداث).

**الملفات اللي في الفولدر ده**

| الملف | فيه إيه |
|---|---|
| `README.md` | الملخص ده، وجدول الـ sprints، وجراف الاعتماديات، والـ data model، والاتفاقيات، والقرارات المفتوحة |
| `sprint-01-foundation.md` … `sprint-09-aftersale-reports-pilot.md` | مهام كل sprint بالعقود الكاملة بتاعتها |
| `api-catalog.md` | كل endpoint جديد في جدول واحد (method، route، permission، sprint، task) |
| `plane-import.csv` | صف لكل مهمة، جاهز يتنسخ في Plane (العنوان، الـ cycle، الأولوية، التقدير، بيعتمد على، الـ labels) |

**متبني خلاص، ومش في الخطة دي** (من `Cycle-01/00-Baseline-Completed-Settings.md` وصفحة alasi-docs `services/crm/01-overview-and-status.md`):
إعداد الموديول (ADM-01)، تقويم العمل و`CrmWorkingTimeCalculator` (ADM-05)، حقول التأهيل (ADM-06)، أسباب الخسارة (ADM-07)، إعدادات التايمرات (ADM-08)، قواعد وقوالب المتابعة (ADM-09)، مصادر العملاء (LNK-01)، Customer 360 / العميل المسودة / الـ timeline / روابط الأسرة (SW-01..03 الجزء 1)، الـ WhatsApp core (85%، و`#1082` لسه شغالين فيه).

### جدول الـ sprints

| Sprint | الاسم | المهام | النقط | الناتج الأساسي | بيبدأ بعد |
|---|---|---|---|---|---|
| S1 | الأساس والصلاحيات | 7 | 34 | شجرة الصلاحيات، 7 roles، الـ masking، التقاط الـ UTM | – |
| S2 | الـ Workflow engine | 9 | 55 | 3 pipelines، تايمرات الـ SLA، قواعد التوزيع، بوابة الانتقال | S1 (ADM-02) |
| S3 | محرك الاستقبال والـ kanban APIs | 9 | 55 | الـ lead يدخل في < 60 s، APIs للـ board/cards/gates/journey/control-tower | S2 |
| S4 | شاشات المحرك ومساحة شغل الـ leads | 10 | 50 | مراجعة التكرار، الـ set-aside، board + table + drawer للـ leads، lead يدوي، تسجيل التواصل | S3 |
| S5 | بوابات الـ lead والمهام | 10 | 50 | Assign، qualify + convert، nurturing، close، بانل المهام، خطة المتابعة | S4 |
| S6 | الـ Opportunities، وToday، والـ Control Tower | 12 | 60 | board الـ opportunities، مشاركة الـ CV، قفل الـ Won، snapshot الـ Lost، Today، الـ Control Tower، سجل النشاط | S5 |
| S7 | ربط إسناد والـ WhatsApp | 12 | 63 | إنشاء طلب، ربط أوتوماتيك، مراجعة الارتباط، مزامنة الدفع، الـ attribution، أحداث ما بعد التسليم، الـ WA bridge | S6 (أجزاء ممكن تبدأ بعد S3) |
| S8 | الحملات والإشعارات | 8 | 42 | دورة حياة الحملة، المصروف، الـ ROAS، الـ win-back، 22 إشعار | S7 (LNK-07) |
| S9 | ما بعد البيع، التقارير، الـ pilot | 11 | 55 | الـ check-ins، صفحة الـ survey، تجديد الإيجار، At Risk، SLA-02، RPT-01، RPT-02، بوابة الـ pilot | S7، S8 |

### جراف الاعتماديات (epics)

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

### الجداول الجديدة واللي اتغيرت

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

الأعمدة الكاملة لكل جدول موجودة في المهمة اللي بتعمله.

### قواعد البيزنس الأساسية (باختصار)

- الـ lead بيبقى opportunity بس عن طريق بوابة الـ Qualify (atomic convert). محدش يقدر ينقل كارت لـ **Won** بإيده؛ الدفعات المالية المؤكدة بس هي اللي بتعمل كده، والـ refund أو المرتجع في الضمان بيعكسه مرة واحدة.
- العميل ليه بالكتير lead واحد مفتوح لكل خدمة. تطابق رقم التليفون لوحده عمره ما بيدمج عملاء؛ بيفتح مراجعة تكرار.
- تايمرات الـ SLA بتعد ساعات العمل من تقويم العمل. الـ escalation بينبّه بس (وممكن يعيد تعيين lead في New أوتوماتيك)؛ عمره ما بيقفل record.
- الـ Lost ممنوع طول ما الـ opportunity عليها طلب إسناد نشط (Submitted, Reserved, ContractSigned, PartiallyPaid, Paid, InProcess, Arrived, Delivered).
- `No Answer` عمره ما بيقفل lead؛ لما يوصل لأقصى عدد محاولات (3) بيتنقل لـ Nurturing. الـ Nurturing بيقفل الـ lead بعد 180 يوم عمل أو 3 تأجيلات.
- كل قاعدة بتتطبق على السيرفر. الـ frontend عمره ما بيحسب الـ SLA، ولا بيخبي داتا من نفسه: الحقول الـ masked بترجع `null`.
- تغييرات الإعدادات بتتطبق على التايمرات الجديدة والـ records الجديدة بس؛ التايمرات الشغالة والـ records المقفولة عمرها ما بتتغير (D-04).

### مش داخل في الخطة

- Phase 2: استيراد مصروف الإعلانات أوتوماتيك (Meta/TikTok/Snap APIs)، تسجيل المكالمات والـ AI QA، الـ loyalty.
- تارجتات المبيعات والعمولات (بتفضل في موديول `Sales`).
- شغل الـ WhatsApp core اللي متبني خلاص أو لسه شغالين فيه (`#753`…`#1082`).

### مستني موافقة

1. **أسماء الصلاحيات.** الـ frontend بيستخدم بالفعل `Crm.Leads.Create`، `Crm.Leads.ViewList`، `Crm.Leads.ViewDetails`، `Crm.Leads.ReviewMatches`، `Crm.Leads.Export` (`alasi/projects/core`). الـ ADM-02 بيسميهم `Leads.CreateManual`، `Leads.ViewMy`، `Leads.ResolveDuplicates` وواحدة global `Crm.Export`. مهمة Sprint 1 `CRM-ADM02-BE` بتفترض إن أسماء الـ ADM-02 هي اللي هتمشي والقديمة هتتغير في نفس التغيير؛ الـ backend lead لازم يأكد.
2. **الـ Lead list API.** الـ frontend بينادي بالفعل `GET api/crm/leads`، `/summary`، `/customer-matches`، `/inquiries`، `/match-reviews` (لسه على mock data). الخطة دي بتسيب الـ routes دي للـ table والـ lead اليدوي، وبتضيف `api/crm/pipelines/*` (WF-05) للـ board. أكدوا إن الاتنين هيفضلوا.
3. **حقل الـ Concurrency.** الـ source docs بتقول `RowVersion`. الـ ABP entities في alasi-Backend عادةً بتستخدم `ConcurrencyStamp`. العقود اللي تحت مكتوب فيها `rowVersion`؛ غيّروها لـ `concurrencyStamp` لو الـ backend هيفضل على اسم الـ ABP.
4. صفحات الـ CRM في alasi-docs (`services/crm/01..04`) حالتها `docStatus: review`، مش approved. صفحة 03 بتقول إن المحرك وفلو الـ opportunity "approved design, not implemented". القواعد اللي في الخطة دي جاية من ملفات تصميم الـ LastCycles ومتفقة مع صفحة 03؛ وأي قاعدة موجودة في الـ LastCycles بس متعلّم عليها "design file only" في المهمة بتاعتها.

---

## الاتفاقيات المستخدمة في كل عقد

### الـ Ids، وتسمية المهام، والأولوية

- الـ Task id: `CRM-<STORY>-<BE|FE|QA>`، مثلاً `CRM-SW08-FE`. لما يكون فيه Plane ticket موجود بالفعل، رقمه بيفضل زي ما هو (`#774`).
- الأولوية (قيم Plane): **Urgent** بتوقف مهام تانية في نفس الـ sprint أو اللي بعده؛ **High** على الـ critical path لبوابة الـ pilot؛ **Medium** محتاجينها للـ pilot بس مفيش حاجة مستنياها؛ **Low** ممكن تتنقل للـ sprint اللي بعده.
- التقدير: story points (1, 2, 3, 5, 8, 13). الـ 13 معناها إن المهمة لازم تتقسم لو مش هتكفي developer واحد في sprint واحد.
- "بيعتمد على" معناها إن المهمة متتعملش لها merge قبل ما المهام دي يتعملها merge. الـ frontend ممكن يبدأ بدري على العقد بـ mock، بس مبيتعملوش merge غير لما مهمة الـ backend يتعملها merge.

### الـ HTTP

- الـ Base path: `api/crm` (الـ constant الموجود `CRM_API` في `PS/crm`). routes الـ workflow designer بتفضل تحت `api/workflow/service-flow-designer`.
- كل endpoint محتاج tenant user عامل sign-in والـ permission المذكورة. مفيش CRM endpoint بيشتغل على الـ host side. الـ endpoints الـ anonymous الوحيدة هي صفحة مشاركة الـ CV وصفحة الـ survey؛ الاتنين بيستخدموا 128-bit random token، وليهم expiry، وrate limit، ومتضافين في `public-endpoint-baseline.txt`.
- الـ Paged lists: الـ request فيه `skipCount`، `maxResultCount` (max 100، والسيرفر بيفرضه)، `sorting`؛ والـ response `{ "items": [], "totalCount": 0 }`.
- الـ Cursor lists (أعمدة الـ kanban): الـ request فيه `cursor`، `limit` (max 50)؛ والـ response `{ "items": [], "nextCursor": "string|null" }`.
- التواريخ: UTC ISO 8601 في الـ JSON. الـ frontend بيعرضها بتوقيت الرياض باستخدام date helpers بتوع `@alasi/core`.
- الفلوس: `decimal` SAR، رقمين عشريين، واسم الحقل بيخلص بـ `Sar`.
- الـ Concurrency: كل write على lead أو opportunity أو task أو timer بيبعت `rowVersion`؛ والقيمة القديمة بترجع `409` بالكود `Crm.Errors.ConcurrencyConflict`.
- الـ Idempotency: كل command بيعمل حاجة جديدة أو بينقل stage بيقبل الـ header `X-Idempotency-Key` (uuid). نفس الـ key خلال 24 h بيرجع أول نتيجة.
- الحقول الـ masked (من غير `ViewContactInfo`، `ViewIdentityInfo`، `ViewFinancialSummary`، `ViewComplaintsAndRatings`) بترجع `null` وعمرها ما بتظهر في الـ logs.

### الأخطاء

ABP error body، نفس اللي الـ error interceptor بتاع الـ frontend بيقراه بالفعل:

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

- `400` validation (أخطاء الحقول في `validationErrors`)، `403` permission أو scope ناقص، `404` مش موجود في الـ tenant/scope بتاع اللي بينادي (record في فرع تاني برضه بيرجع 404، عشان وجوده ميتسربش)، `409` تعارض concurrency أو state، `422` بوابة وقفت انتقال (البوابات في `data.gates`).
- الـ frontend دايماً بيعرض الـ `message` بتاعة الـ backend؛ والـ localized fallback بيستخدم بس لما مفيش message.

### الـ Realtime (SignalR)

CRM hub group واحد لكل tenant وفرع، بيتعمله join على السيرفر بعد فحص الـ permission (`crm:{tenantId}:{branchId}`)، وكمان واحد لكل user (`crm-user:{userId}`). أسماء الأحداث والـ payloads بتاعتها مكتوبة في المهمة اللي بتطلّعها.

### الـ Frontend

- الكود بيتحط في `alasi/projects/PS/crm` (pages، components، services، models)، نفس هيكل الـ lib الواحد زي النهارده.
- عناصر المنيو بتعدي على `menu.ts` مع entry في `MenuPermissions` (شوف `CLAUDE.md`، "Adding a page or module").
- كل نص بيتحط في `ar-locale-parts` و`en-locale-parts`.
- شاشات الـ v2 prototype في `LastCycles/ui-v2/*.html` (النسخة الـ live: `https://bahaamagdygit.github.io/alasi-crm-v2/`) هي المرجع البصري لكل شاشة.
