  # Sprint 3: محرك الاستقبال والـ APIs بتاعة الـ kanban

**الهدف.** أي تواصل وارد يتحول لـ lead نضيف، متطابق مع عميل، متقيّم ومتوزّع في أقل من 60 ثانية، والـ board يقدر يقرا آلاف السجلات بسرعة.

**ملفات المصدر:** `Cycle-02/01-ENG-01-to-05-...md`، `Cycle-02/02-WF-01-to-05-...md` (WF-05).
**الـ Business docs:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (review) — بتوصف المحرك بخطواته الـ 8؛ والكود متفق إنه لسه مش متبني. الـ frontend الحالي بيكلم فعلاً `api/crm/leads/customer-matches` و`/inquiries` و`/match-reviews` (على mock data)؛ السبرينت ده بيخليهم حقيقيين.

| التاسك | النوع | الأولوية | النقط | بيعتمد على |
|---|---|---|---|---|
| CRM-ENG01-BE | BE | Urgent | 8 | CRM-ADM02-BE |
| CRM-ENG02-BE | BE | Urgent | 5 | CRM-ENG01-BE |
| CRM-ENG03-BE | BE | Urgent | 8 | CRM-ENG02-BE, CRM-LNK02-BE |
| CRM-ENG04-BE | BE | Urgent | 8 | CRM-ENG03-BE, CRM-WF02-BE, CRM-WF03-BE |
| CRM-ENG-INTAKE-BE | BE | High | 5 | CRM-ENG01-BE |
| CRM-WF05-BE-BOARD | BE | Urgent | 8 | CRM-WF04-BE |
| CRM-WF05-BE-GATES | BE | Urgent | 5 | CRM-WF04-BE |
| CRM-WF05-BE-JOURNEY | BE | High | 5 | CRM-WF04-BE |
| CRM-S3-QA | QA | High | 3 | كل اللي فوق |

---

## CRM-ENG01-BE: الأحداث الواردة الخام والـ queue الدائم

**جدول `crm.CrmInboundEvents`**

| Column | النوع | ملاحظات |
|---|---|---|
| `Id` | guid | |
| `Provider` | nvarchar(32) | `WebForm, MobileApp, ContactUs, RegisterNoRequest, Manual, WhatsApp, MetaLeadAd` |
| `ExternalEventId` | nvarchar(128) | unique مع `Provider` (idempotency) |
| `PayloadJson` | nvarchar(max) | خام، متشفّر at rest؛ عمره ما يتكتب في الـ log |
| `Status` | int | `Pending=1, Processed=2, SetAside=3, Unrouted=4, Failed=5` |
| `SetAsideReason` | nvarchar(64) null | `InvalidPhone, SpamKeyword, TestData, RapidDuplicate` |
| `ResultLeadId` | guid null | |
| `Attempts`, `LastError` | int, nvarchar(500) null | نص الخطأ من غير PII |
| `ReceivedAtUtc`, `ProcessedAtUtc` | datetime2 | بيتحفظ 90 يوم، وبعدين بيتمسح |

**الـ Worker (host منفصل، H7).** بياخد صفوف `Pending` على batches بـ distributed lock، بيشغّل الخطوات ENG-02..04، وبيحط `Processed` مع `ResultLeadId`. لو حصل خطأ تقني: retry بـ exponential (5 محاولات)، وبعدين `Failed` + alert. إعادة تشغيل event اتعالج قبل كده عمرها ما تعمل lead تاني.

**الـ Contract (producer داخلي)** — `ICrmInboundEventWriter.WriteAsync(provider, externalEventId, payload, attribution)`؛ بيستخدمه ENG-INTAKE وWA-02. مفيش HTTP endpoint للكتابة.

---

## CRM-ENG02-BE: توحيد البيانات وتحديد العميل

- الموبايل يتحول لـ E.164 بـ `libphonenumber` (الـ region الافتراضي SA). الإيميل يتحول lower-case ويتعمله trim.
- **جدول `crm.CrmContactIdentities`**: `Id`، `CustomerId`، `Kind` (`Phone, Email, WaBsuid, LeadgenId`)، `Value` (بعد التوحيد)، unique `(TenantId, Kind, Value)`.
- المطابقة:
  - تطابق في رقم الهوية / الإقامة → ربط أوتوماتيك بالعميل ده.
  - تطابق في الموبايل بس أو الاسم بس → ما يتربطش حاجة، يتعمل `CrmDuplicateReviewTask` (S4) ونكمّل بعميل draft عليه علامة `PendingReview`.
  - مفيش تطابق → يتعمل عميل draft (`Customer.IsDraft = true`) في موديول Customers المشترك.
- عمره ما يحصل merge في السر. وعمرنا ما نكتب الموبايل أو الهوية أو نص الرسالة في الـ log.

---

## CRM-ENG03-BE: التنضيف، الإثراء، التصنيف والتقييم

- **التنضيف:** موبايل غلط، كلمات spam/test (من إعدادات الأولوية، S4) → `SetAside` مع السبب. نفس العميل + نفس الخدمة + نفس القناة جوه نافذة الـ rapid-duplicate (الافتراضي 10 دقايق) → يتربط بأول event.
- **الإثراء:** المصدر، القناة، الـ campaign key، الـ promo code (من الـ attribution)، الفرع (city map أو الفرع الافتراضي)، `LastSalesOwnerId` بتاع العميل.
- **التصنيف:** الخدمة، الجنسية، المهنة، حالة التأشيرة من حقول الفورم، أو إجابات منيو الواتساب، أو الكلمات المفتاحية. اللي مش معروف يفضل فاضي؛ عمرنا ما نرفض.
- **التقييم:** مجموع الـ rules الفعالة، كل واحدة بسببها اللي بيظهر على الكارت.

الـ rules الافتراضية (تتعدل في S4):

| الـ Rule | النقط |
|---|---|
| عميل راجع | +30 |
| التأشيرة طلعت | +25 |
| campaign ليها أولوية | +20 |
| رقم موبايل سعودي | +10 |

Score ≥ 50 → أولوية `High` (الـ SLA بتاع أول رد 15/30 دقيقة بدل 30/60).

بيتحفظ على الـ lead: `PriorityScore`، `Priority` (`Normal, High`)، `PriorityReasonsJson` (`[{ "code": "ReturningCustomer", "points": 30 }]`).

---

## CRM-ENG04-BE: إنشاء الـ lead وتوزيعه

**القواعد**
- lead واحد مفتوح لكل عميل لكل خدمة: لو فيه واحد موجود، الـ event يتربط بيه (entry في الـ timeline) بدل ما نعمل lead جديد.
- عميل في الـ blacklist أو موقوف: عمره ما يتوزّع أوتوماتيك على rep عادي؛ بيروح لـ queue المشرف مع تحذير أحمر.
- Walk-in (D-02): lead يدوي بقناة `BranchVisit` / `WalkIn`، واللي عامله rep مؤهل في الفرع ده، و`assignToMe = true` → يتوزّع على اللي عامله.
- غير كده، أول تطابق هو اللي بيكسب:
  1. `LastSalesOwner` لما `PreferLastOwnerForReturningCustomer` يكون شغال واليوزر ده متاح.
  2. rules الـ WF-03 حسب `PriorityOrder`.
  3. استبعاد اليوزرز اللي في إجازة، أو غايبين، أو برّه الشيفت (contract الحضور بتاع HR).
  4. الاختيار بـ `RoundRobin` أو `LowestOpenLoad`، مع تخطي الأعضاء اللي وصلوا `MaxOpenLeadsCap`.
  5. مفيش حد متاح → `Unassigned Queue` + alert فوري للمشرف (مفيش تأجيل لبعد ساعات الشغل).
- بيكتب `crm.CrmLeadAssignmentLogs` (`LeadId`، `FromUserId null`، `ToUserId null`، `Reason` (`Engine, WalkIn, Manual, SlaAutoReassign, Bulk`)، `ActorUserId null`، `OccurredAtUtc`)، بيبدأ تايمر أول رد، وبيبدأ خطة الـ ADM-09.

**SignalR** لجروب الفرع:

```json
{ "event": "CrmLeadCreated", "leadId": "l1...", "stageId": "s1", "ownerId": "u1...", "service": "recruitment" }
```

ولجروب اليوزر بتاع الـ owner `CrmLeadAssigned { leadId }`.

**معايير القبول**
- الـ event يوصل → الـ lead يظهر على الـ board في < 60 s (p95) مع 200 event/دقيقة.
- إجازات HR بتتحترم؛ لما كل الأعضاء يكونوا مش موجودين الـ lead يفضل unassigned والمشرف ياخد alert.

---

## CRM-ENG-INTAKE-BE: ربط القنوات بالمحرك

كل قناة بتكتب inbound event؛ ولا واحدة فيهم بتكلم المحرك مباشرة.

| القناة | الـ Trigger | `Provider` |
|---|---|---|
| فورمز موقع العميل / ContactUs | الـ ContactUs command الموجود | `ContactUs` / `WebForm` |
| تسجيل من غير طلب | job: سجّل من 24 ساعة ومفيش طلب | `RegisterNoRequest` |
| تطبيق الموبايل | نفس الـ commands من التطبيق | `MobileApp` |
| Lead يدوي (SW-05) | `POST api/crm/leads/inquiries` | `Manual` |

**الـ Contract — lead يدوي (route موجود، بقى حقيقي)**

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

الـ Response (نتيجة من 5، و`outcome` عبارة عن enum):

```json
{ "outcome": "NewLeadCreated", "leadId": "l9...", "inboundEventId": "e3...", "message": "تم إنشاء العميل المحتمل" }
```

`outcome`: `NewLeadCreated | AssociatedWithOpenLead | CustomerMatchRequiresReview | SubmittedForProcessing | Failed`. المسار اليدوي بيشغّل المحرك inline (بميزانية 5 s) ولو ما خلصش بيرجع لـ `SubmittedForProcessing`.

**الـ Validation (400):** `customerName` مش فاضي؛ `mobileNumber` E.164 صحيح؛ `identityType` مطلوب لما `identityNumber` يكون متحدد؛ `service`، `branchId` (واحد من فروع اليوزر)، `sourceCode` (source فعال من LNK-01)، `channel` مطلوبين؛ `campaignId` لازم يكون campaign فعالة؛ `assignToMe` بس مع `BranchVisit` / `WalkIn` (`Crm.Errors.AssignToMeNotAllowed`).

---

## CRM-WF05-BE-BOARD: الـ Board وكروت الأعمدة

`GET api/crm/pipelines/board` · `Crm.Leads.View*` أو `Crm.Opportunities.View*` (حسب `entityType`)

الـ Query: `entityType=Lead|Opportunity`، `service=recruitment|leasing|transfer|all`، `scope=My|Team|Unassigned|All`، `view=` (كود الـ saved view)، `search=`، `ownerId=`، `sourceCode=`، `campaignId=`، `priority=`، `slaStatus=`.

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

`flag`: `null | Blacklist | Suspended | AtRisk`. الـ `allowedTargetStageIds` جايين من `CoreServiceFlowAvailableSteps`، فالـ frontend عمره ما يعرض نقلة مش مسموحة.

`OpportunityCardDto` = نفس الأساس وزيادة عليه `origin`، `requestRef` (`{ id, number, status }` أو null)، `cvHold` (`{ expiresAtUtc }` أو null)، `selectedOptionLabel`.

`GET api/crm/pipelines/columns/{stageId}/cards` · نفس الـ permissions · `?entityType=&cursor=&limit=15&sort=sla|value|rotting|newest` + نفس الفلاتر → `{ "items": [LeadCardDto], "nextCursor": "…|null" }`.

**معايير القبول:** < 200 ms p95 مع 1 000+ سجل في العمود؛ الفلاتر والـ scope بيتطبقوا على السيرفر؛ الحقول المخفية (masked) بترجع `null`.

---

## CRM-WF05-BE-GATES: الـ gates قبل النقل وتغيير الـ stage

`GET api/crm/pipelines/cards/{entityType}/{id}/transition-gates?targetStageId=` · permission العرض بتاعة الـ entity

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

`requiredModal`: `None | Qualify | CloseLead | Nurturing | Reassign | CvShare | Lost | WonLocked | ActiveRequestBlocked`. الـ frontend بيفتح الـ modal ده؛ عمره ما يقرر لوحده.

`PATCH api/crm/pipelines/cards/{entityType}/{id}/stage` · header `X-Idempotency-Key` · الـ permission: key الأكشن (مثلاً `Leads.Qualify` لـ Qualified، `Leads.Close` لـ Closed، `Opportunities.CloseLost` لـ Lost، وغير كده `Leads.LogContact` / `Opportunities.PresentOptions`)

```json
{ "targetStageId": "s3", "rowVersion": "AAAAAAAB9Hc=", "reason": null, "payload": null }
```

الـ `payload` بيشيل بيانات الـ gate لما النقلة تيجي من modal (إجابات التأهيل، سبب الخسارة، snapshot)؛ والـ endpoints بتاعة الـ modals في S5/S6 بتكلم نفس الـ service.

`200` → الكارت بعد التحديث. `422` →

```json
{ "error": { "code": "Crm.Errors.TransitionBlocked", "data": { "gates": [
  { "gate": "G-QUAL", "code": "Crm.Errors.QualificationIncomplete", "missingFields": ["visaStatus"] }
] } } }
```

`409 Crm.Errors.ConcurrencyConflict` → الـ frontend بيعمل reload للكارت.

---

## CRM-WF05-BE-JOURNEY: الرحلة والـ control tower

`GET api/crm/pipelines/cards/{entityType}/{id}/journey` · permission العرض + `Crm.Timeline.View`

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

رحلة الـ opportunity بتبدأ بخطوات الـ lead اللي جت منه.

`GET api/crm/pipelines/control-tower` · `Crm.ControlTower.View` · `?entityType=Lead|Opportunity&service=&branchId=`

```json
{
  "stages": [{ "stageId": "s2", "nameAr": "قيد التواصل" }],
  "reps": [{ "userId": "u1...", "name": "سارة", "isActive": true, "openCount": 38, "cap": 40, "slaOnTimePercent": 0.92, "avgFirstResponseWorkingMinutes": 14 }],
  "cells": [{ "stageId": "s2", "userId": "u1...", "count": 12, "valueSar": 198000.00, "slaLateCount": 1 }],
  "unassigned": [{ "stageId": "s1", "count": 19, "valueSar": 0, "slaLateCount": 4 }]
}
```

الـ Drill-down بيعيد استخدام `columns/{stageId}/cards?ownerId=`.

---

## CRM-S3-QA

- الحمل: 200 event/دقيقة لمدة 30 دقيقة؛ p95 من الـ event للـ board < 60 s؛ الـ board والأعمدة < 200 ms.
- الـ Idempotency: نفس `(Provider, ExternalEventId)` مرتين → lead واحد.
- المطابقة: تطابق الهوية بيربط؛ تطابق الموبايل بيفتح review؛ مفيش merge في السر.
- عزل الـ tenants وفحص الـ log بتاع H11 (مفيش موبايل/هوية/نص رسالة في الـ logs).
