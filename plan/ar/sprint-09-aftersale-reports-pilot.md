# Sprint 9: ما بعد البيع، والتقارير، وبوابة الـ pilot

**الهدف.** العملاء بيتتابعوا خلال ضمان الـ 90 يوم، العملاء الزعلانين بيتلقطوا بدري، تجديدات الإيجار بتتفتح في ميعادها، والطلبات الواقفة بيحصل فيها تواصل استباقي؛ الإدارة بتاخد تقارير الـ funnel وأداء الفريق؛ ومكتب الـ pilot بيشتغل live.

**ملفات المصدر:** `Cycle-06/02-Epic-08-AFS-...md`، `Cycle-06/03-Epic-09-...md`، `Cycle-06/UI-Brief-AfterSale-and-Reports.md`.
**مرجع الـ UI:** `ui-v2/growth.html` (تابات ما بعد البيع والتقارير).
**ملفات البيزنس:** لسه مفيش صفحة في alasi-docs بتغطي ما بعد البيع أو At Risk أو تقارير الـ CRM؛ القواعد تحت "موجودة في ملف التصميم بس". الأيام التقويمية مقابل أيام العمل (Conflict 4)، وانتهاء الاستبيان بعد 7 أيام (G-07)، وInactivityMonths 12 (G-08)، ومفيش review gating (D-03) دي قرارات متسجلة في ملفات الـ LastCycles الرئيسية.

| التاسك | Plane | النوع | الأولوية | النقط | بيعتمد على |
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
| CRM-PILOT-QA | – | QA | Urgent | 3 | كل S1–S9 |

---

## CRM-AFS01-BE: إعدادات ما بعد البيع (#860)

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

الـ Validation: أيام المتابعة تصاعدي، كل يوم من 1..365؛ أيام الإيجار 1..90؛ الحد الأقصى 1..90؛ الانتهاء 1..30؛ النافذة 1..365؛ العدد 2..10؛ `publicReviewUrl` يا https يا فاضي. الخطط اللي شغالة بتحتفظ بالـ snapshot بتاعها (D-04).

## CRM-AFS01-FE

صفحة إعدادات "ما بعد البيع" تحت إعدادات الـ CRM فيها الحقول اللي فوق وحدودها.

---

## CRM-AFS02-BE: خطط متابعة الضمان وتجديد الإيجار (#861, RET-03)

- بتبدأ مع `WorkerHandoverConfirmedEvent` (استقدام / تأجير) أو مع بداية تجربة النقل؛ اقرا `WarrantyEndDate` من العقد (الافتراضي 90 يوم).
- الاستقدام والنقل: تاسك `Call` واحدة لكل يوم متابعة (أيام تقويمية من التسليم)؛ التاسك اللي تيجي في ويك إند أو أجازة بتتنقل لبداية نافذة العمل اللي بعدها.
- التأجير: متابعة واحدة بعد التسليم، وبعدين تجديد الإيجار.
- الـ opt-out بيلغي المتابعات الجاية فوراً.
- **تجديد الإيجار:** قبل نهاية العقد بـ `leaseRenewalDaysBefore`، افتح opportunity `origin = LeaseRenewal` للـ owner مع `leaseRenewal { contractId, contractNumber, endsOn }`. لو العميل عنده شكوى مفتوحة أو آخر تقييم ≤ `lowRatingMax`، افتح care task الأول واقفل التجديد (`Status = BlockedByCare`) لحد ما الـ care task تتقفل.

`GET api/crm/after-sale/checkins?due=today|overdue|upcoming&assignee=me` · `Crm.AfterSale.ExecuteCheckins` → ليستة تاسكات (TaskDto + `checkinDay`، `handoverDate`، `warrantyEndDate`).
`GET api/crm/after-sale/lease-renewals?status=Open|BlockedByCare` · `Crm.Opportunities.View*`.

---

## CRM-AFS03-04-BE: إرسال الاستبيانات والردود (#862, #863)

**جدول `crm.CrmSurveys`**: `Id`، `CustomerId`، `Trigger` (`AfterHandover, ComplaintClosed, LeaseEnded`)، `RelatedEntityId`، `TokenHash`، `SentAtUtc`، `ExpiresAtUtc`، `Rating null` (1..5)، `Comment nvarchar(1000) null`، `AnsweredAtUtc null`، `Status` (`Sent, Answered, Expired`).

- ابعت بس لو مفيش استبيان اتبعت للعميل في آخر `surveyFrequencyCapDays`، والعميل مش suppressed.
- التقييم ده عن خدمة المكتب، منفصل عن تقييم العامل؛ بيتخزن كـ `LastCustomerRating` في Customer 360 (منفصل عن تقييمات ISNAD اللي بتتعمل لها sync).
- تقييم ≤ `lowRatingMax` → care task عاجلة + إشعار #15 + تقييم At Risk (AFS-05) + إيقاف التسويق.

**الـ Public endpoints** (anonymous، rate limit، `public-endpoint-baseline.txt`):

`GET api/public/crm/surveys/{token}` → `{ "status": "Available", "officeName": "…", "question": "…" }`
`status`: `Available | AlreadyAnswered | Expired | Invalid | Unavailable`.

`POST api/public/crm/surveys/{token}` — `{ "rating": 4, "comment": "خدمة ممتازة" }` → `200` أو `409 Crm.Errors.SurveyAlreadyAnswered` / `410 Crm.Errors.SurveyExpired`. التقييم 1..5 إجباري، والتعليق ≤ 1000.

## CRM-AFS03-FE: صفحة الاستبيان العامة (customer_web)

Route `/survey/:token`، الـ tenant من الـ host، mobile-first، نجوم 1–5 + تعليق اختياري، والـ 8 حالات كلهم: Available، Already answered، Expired، Invalid link، Unavailable، Loading، Submitting، Error (مع retry). العربي افتراضي، والإنجليزي مدعوم.

---

## CRM-AFS05-BE: محرك At Risk والطلبات الواقفة (SLA-02)

**جدول `crm.CrmAtRiskFlags`**: `Id`، `CustomerId`، `RaisedAtUtc`، `RaisedBy` (`SecondComplaint, LowRating`)، `ClearedAtUtc null`، `ClearedBy null` (`Auto, Supervisor`)، `ClearReason null`، `CareTaskId`.

- الرفع: `atRiskComplaintCount` شكوى خلال `atRiskWindowDays`، أو تقييم ≤ `lowRatingMax`. بيعمل care task للـ supervisor، وإشعار #16، وbadge أحمر "At Risk" على Customer 360 والكروت (`flag = AtRisk`)، وبيوقف التسويق.
- الشيل الأوتوماتيك: 0 شكاوى مفتوحة **و** تقييم بعد كده ≥ 3. الشيل اليدوي: الـ supervisor بيقفل الـ care task مع سبب.

`GET api/crm/after-sale/at-risk?status=Open` · `Crm.AfterSale.ManageAtRisk`
`POST api/crm/after-sale/at-risk/{id}/clear` · `Crm.AfterSale.ManageAtRisk` — `{ "reason": "تم حل المشكلة مع العميل", "rowVersion": "…" }`

**SLA-02:** تايمرات `AlertThenEscalate` اختيارية على stages الطلبات التشغيلية (config لكل stage خدمة، `TimerKind = OperationalStuck`). التحذير → القسم بيوصله إشعار؛ التصعيد → مدير القسم بيوصله إشعار + تاسك CS "إبلاغ العميل بالتأخير" (مع أكشن `CRM_DELAY_NOTICE`). حالة الطلب والقواعد التشغيلية بتاعة الـ 90/120 يوم عمرها ما بتتغير. أحداث التأخير/الإلغاء في اللوجستيات بتعمل نفس تاسك الـ CS.

## CRM-AFS-FE: تاب ما بعد البيع

تاب ما بعد البيع في `growth.html`: المتابعات المستحقة النهارده / المتأخرة (التنفيذ = تسجيل تواصل)، ليستة At Risk مع أكشن الشيل، كروت تجديد الإيجار (المثال المقفول بيعرض لينك الـ care task)، ومعاينة الاستبيان مع switcher للـ 8 حالات.

---

## CRM-RPT01-BE: تقرير الـ funnel والقنوات والحملات (M18 read copy)

بيشتغل على الـ reporting read copy المنفصلة (التحديث ≤ 5 دقايق). التجميع دايماً بـ `CrmStandardStage`، عمره ما يكون باسم الـ stage.

`GET api/crm/reports/funnel` · `Crm.Reports.ViewFunnel`
الـ Query: `from`، `to` (تواريخ الرياض)، `channel`، `campaignId`، `service`، `branchId`، `employeeId`، `includePreCrmRequests` (bool).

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

حساب التواريخ: الـ leads في فترة وصولها، المدفوعات في فترة تأكيد المالية، والـ refunds بتتخصم في فترة تأكيد الـ refund. النطاق: الإدارة والتسويق = الشركة كلها؛ الـ supervisors = فروعهم؛ وموظفين المبيعات ملهمش access.

`GET api/crm/reports/funnel/drilldown?stage=&…same filters…&skipCount=&maxResultCount=` → ليستة سجلات.
`GET api/crm/reports/funnel/export` · `Crm.Reports.ViewFunnel` + `Crm.Export` → `.xlsx`، masked.

## CRM-RPT02-BE: تقرير أداء الفريق

`GET api/crm/reports/team-performance` · `Crm.Reports.ViewTeamPerformance` · `from`، `to`، `branchId`، `teamId`

```json
{ "dataAsOfUtc": "…", "rows": [{ "employee": { "id": "u1...", "name": "سارة", "isActive": true },
  "avgFirstResponseWorkingMinutes": 14, "contactAttemptsPerLead": 1.8, "tasksCompleted": 212, "tasksOverdue": 9,
  "leadToPaidRate": 0.12, "slaMisses": 6, "guaranteeReturns": 1,
  "activityLogLink": "/crm/control-tower?tab=activity&employeeId=u1...&from=2026-12-01&to=2026-12-26" }] }
```

النتايج بتتحسب للـ owner اللي كان ماسك وقت ما النتيجة حصلت (قاعدة إعادة الإسناد). موظفين المبيعات بيشوفوا الصف بتاعهم بس. الـ Export زي RPT-01. تارجتات المبيعات والعمولات بتفضل في `Sales`.

## CRM-RPT-FE: تاب التقارير

`growth.html#reports` (route fragment، بيفتح مع أول ضغطة): badge "آخر تحديث" من `dataAsOfUtc`، وزرار الـ export بيظهر بس مع `canExport`، وfunnel من 8 stages فيه التحويل ووقت العمل، وbars لأسباب الخسارة، وجداول ROI للقنوات والحملات، وdrill-down على كل رقم، وجدول أداء الفريق فيه "عرض في سجل النشاط ↗" لكل صف.

---

## CRM-PILOT-QA: بوابة التشغيل الفعلي لـ pilot المرحلة الأولى

يشتغل في مكتب أو اتنين pilot لمدة أسبوعين. المرحلة التانية (مصروف إعلانات أوتوماتيك، تسجيل المكالمات وAI QA، الولاء) مش هتبدأ غير لما الأربعة دول يعدّوا:

- [ ] كل lead جديد بياخد owner وتاسك متابعة في أقل من 60 ثانية.
- [ ] الـ supervisor بيشوف حركة الفريق والاختناقات (Control Tower + سجل النشاط) وتنبيهات الـ SLA (Today) live.
- [ ] RPT-01 بيعرض الـ funnel الصح (Lead → Paid → Guarantee) لكل قناة وحملة.
- [ ] مكتب الـ pilot بطّل يستخدم شيتات Excel لمتابعة الـ leads.
