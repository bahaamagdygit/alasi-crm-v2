# Sprint 6: الفرص، Today والـ Control Tower

**الهدف.** الـ reps يشتغلوا على الـ opportunities مع مشاركة CVs متتبعة واختيارات متسجلة، الـ Won مقفول على المالية، والـ Lost بيحتفظ بـ snapshot للعرض؛ الـ reps يبدأوا يومهم من Today؛ والـ supervisors يشوفوا الـ load لكل مرحلة ولكل rep وسجل نشاط الفريق.

**ملفات المصدر:** `Cycle-04/01-SW-11-13-...md`، `Cycle-04/02-SW-14-17-...md` (SW-16، SW-17)، `Cycle-04/UI-Brief-Opportunities-Today-Control.md`، `Cycle-05/02-WA-Bridge-...md` (CrmCvShare).
**مرجع الـ UI:** `ui-v2/opportunities.html`، `ui-v2/today.html`، `ui-v2/control-tower.html`.
**ملفات البيزنس:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (review): دورة حياة الـ opportunity والمسارات البديلة. الـ CV hold بتاع 24 ساعة وقائمة حالات G-03 موجودين "في ملف التصميم بس".

| التاسك | Plane | النوع | الأولوية | النقط | بيعتمد على |
|---|---|---|---|---|---|
| CRM-SW11-BE | #780 | BE | High | 5 | CRM-WF05-BE-BOARD |
| CRM-SW11-FE | #780 | FE | Urgent | 8 | CRM-SW11-BE, CRM-SW04-FE-BOARD (components مشتركة) |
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

## CRM-SW11-BE: تفاصيل الـ Opportunity والـ views والإنشاء المباشر (#780)

الـ Board والكروت جايين من WF-05 (`entityType=Opportunity`). أعداد الـ saved views للـ opportunities: `allOpen`، `slaAndHolds`، `mine`، `stalled3d`، `followUpsToday`، `won`، `lost`.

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

`origin`: `QualifiedLead | Direct | SpecialNamed | LeaseRenewal | OperationalIntegration`. `leaseRenewal`: `{ contractId, contractNumber, endsOn }` أو null.

`POST api/crm/opportunities` (مباشر، SW-12) · `Crm.Opportunities.CreateDirect` · `X-Idempotency-Key`

```json
{ "customerId": "c1...", "service": "leasing", "branchId": "3f1c...", "ownerId": null,
  "contractingPartyCustomerId": null, "visaOwnerCustomerId": null,
  "answers": [{ "key": "duration", "value": "6m" }] }
```

لو الإجابات ما عدّتش الـ gate بتاع الـ opportunity المباشرة (مثلاً استقدام مع `visaStatus = Pending`) ← `422 Crm.Errors.DirectOpportunityNotQualified` مع `data.suggestLead: true`؛ والـ frontend بيعرض "إنشاءها كـ lead في الـ nurturing" (بينادي `POST leads/inquiries` بنفس الداتا).

## CRM-SW11-FE: مساحة شغل الـ Opportunities (#780)

- نفس components الـ board/table/drawer بتاعة الـ leads (مشتركة من S4)، `entityType=Opportunity`.
- Funnel bar: قيمة الـ pipeline (SAR)، متوسط الوقت لأول CV، ونسبة التحويل لكل مرحلة.
- أسامي الأعمدة بتتغير حسب الخدمة (جاية من الـ API، عمرها ما تبقى hard-coded).
- عمود الـ Won بيعرض قفل؛ الـ drop عليه ← `requiredModal = WonLocked` ← rollback + info modal ("Won يتسجل تلقائياً مع أول دفعة مؤكدة من المالية").
- تابات الـ Drawer: الـ journey (من أول يوم للـ lead، سهم الـ convert، أسهم الرجوع)، تفاصيل الـ opportunity والعميل، المتطلبات والخيارات (مشاركة الـ CVs، الاختيار، زرار إنشاء الطلب من S7)، والمهام والخطة.
- chip الـ REQ جنب الاسم لما `requestRef` يكون متحدد.

---

## CRM-CVSHARE-BE: مشاركة CVs متتبعة

**جدول `crm.CrmCvShares`**: `Id`، `OpportunityId`، `TokenHash` (SHA-256 لـ random token بـ 128-bit)، `ExpiresAtUtc`، `SharedItemIdsJson`، `OpenedCount`، `FirstOpenedAtUtc null`، `SelectedItemId null`، `SelectedAtUtc null`، `CreatedByUserId`، `IsRevoked`.

`GET api/crm/opportunities/{id}/cv-catalog?nationalityId=&professionId=&skipCount=&maxResultCount=` · `Crm.Opportunities.PresentOptions` — الـ CVs المتاحة متفلترة حسب الإجابات؛ والموردين اللي عندهم نسبة رجوع عالية بيتشالوا (الـ threshold في الـ settings).

`POST api/crm/opportunities/{id}/cv-shares` · `Crm.Opportunities.PresentOptions` · `X-Idempotency-Key`

```json
{ "itemIds": ["cv1", "cv2", "cv3"], "expiresInHours": 72 }
```

```json
{ "shareId": "cs1...", "url": "https://rawafdnajd.isnad.sa/cv/7Hk2...Qz", "expiresAtUtc": "…", "whatsappText": "…" }
```

الـ token بيرجع مرة واحدة بس (الـ hash بس هو اللي بيتخزن). إنشاء share بينقل الـ opportunity لـ PresentOptions (gateway) وعمره ما بيمسح الـ shares القديمة.

`POST api/crm/cv-shares/{shareId}/revoke` · `Crm.Opportunities.PresentOptions`

**الـ Public endpoints** (anonymous، عليها rate-limit لكل IP ولكل token، وموجودة في `public-endpoint-baseline.txt`):

`GET api/public/crm/cv-shares/{token}`

```json
{ "status": "Available", "officeName": "…", "items": [{ "id": "cv1", "displayName": "M. Santos", "nationality": "الفلبين", "age": 29, "experienceYears": 4, "photoUrl": "…", "isAvailable": true }] }
```

`status`: `Available | Expired | Revoked | Invalid`. حقول الـ catalog العامة بس. الـ CV اللي اتحجز لعميل تاني (`ResumeStatusChangedEvent`) بيظهر `isAvailable: false`.

`POST api/public/crm/cv-shares/{token}/select` — `{ "itemId": "cv2" }` ← `200` أو `409 Crm.Errors.CvNoLongerAvailable`.

التأثيرات: أول فتح وكل select بيكتبوا entry في الـ timeline وبيزودوا الـ score؛ الـ select بيبعت `CrmCvSelected { opportunityId, itemId }` لجروب اليوزر بتاع الـ owner؛ والـ KPI "الوقت لأول CVs" بيتخزن على الـ opportunity.

## CRM-CVSHARE-FE: الـ CV picker والصفحة العامة

- الـ Back-office: "عرض الخيارات" بيفتح الـ picker (catalog بـ server paging، اختيار لحد 10)، بيعمل الـ share، بيعرض اللينك مع copy و"إرسال على WhatsApp" (بيستخدم `whatsappText`)؛ تاريخ الـ shares في الـ drawer مع عدد مرات الفتح؛ ولما CV متشارك يبقى مش متاح، زرار "إرسال 3 بدائل" بيختار 3 CVs شبهه مقدماً.
- الصفحة العامة في `customer_web` (route `/cv/:token`، والـ tenant من الـ host): ليستة كروت CVs، زرار اختيار، والحالات Available / Expired / Revoked / Invalid / Unavailable item / loading / error.

---

## CRM-SW12-BE: تسجيل أو تغيير الاختيار والـ hold بتاع 24 ساعة (#781)

`POST api/crm/opportunities/{id}/selection` · `Crm.Opportunities.RecordSelection`

```json
{ "itemId": "cv2", "source": "Rep", "notes": null, "rowVersion": "…" }
```

`source`: `Rep | CustomerLink`. تسجيل الاختيار ما بيحجزش العاملة في العمليات؛ وينفع يتغير لحد ما يبقى فيه request أو reservation (`Crm.Errors.SelectionLocked`). في الاستقدام: بيبدأ مؤقت `CvHold24h` (WF-02).

Job لما الـ hold يخلص: بيرجّع لـ PresentOptions (سهم `return`، سبب `CvHold24hExpired`)، بيعمل task urgent (`isUrgent: true`)، وبيبعت `CrmCvHoldExpired { opportunityId }`.

## CRM-SW12-FE: modals الاختيار والـ opportunity المباشرة

- modal "تسجيل / تغيير الاختيار" مع info note إنه ما بيحجزش العاملة.
- Banner أحمر على الكارت وفي الـ drawer لما الـ hold يخلص.
- modal "+ فرصة مباشرة": بحث عن العميل (server، وبيراعي الـ permissions)، الخدمة، الفرع، الـ owner (الافتراضي أنا)، الطرف المتعاقد / صاحب التأشيرة من روابط الأسرة، وحقول ADM-06 الديناميكية؛ ومع `DirectOpportunityNotQualified` بيعرض "تحويلها لعميل محتمل قيد الرعاية".

---

## CRM-SW13-BE: قفل الـ opportunity كـ Lost مع snapshot للعرض (#784، modal D05)

`POST api/crm/opportunities/{id}/lost` · `Crm.Opportunities.CloseLost` · `X-Idempotency-Key`

```json
{
  "lossReasonId": "lr8...",
  "offerSnapshot": { "offeredOption": "عاملة فلبينية — باقة 6 شهور", "offeredOptionRefId": "pkg12", "offeredPriceSar": 18500.00, "offeredWaitingDays": null },
  "notes": null, "rowVersion": "…"
}
```

**القواعد**
- السبب من تصنيف `OpportunityLoss` بس.
- الـ snapshot بيبقى مطلوب حسب الـ `systemMapping` بتاع السبب، عمره ما يبقى حسب اسمه: `Price` ← `offeredOption` + `offeredPriceSar > 0`؛ `WaitingTime` ← `offeredOption` + `offeredWaitingDays > 0`؛ الباقي ← الـ snapshot بيتجاهل.
- لو فيه request نشط (حالات G-03) ← `422 Crm.Errors.ActiveRequestBlocksLoss` مع `data.request { id, number, status }`.
- بيوقف الخطة والمهام المعلقة؛ وعمره ما بيلغي request أو بيرجّع payment.

**جدول `crm.CrmOfferSnapshots`** (insert بس): `Id`، `OpportunityId`، `LossReasonId`، `SystemMapping`، `Service`، `OfferedOption`، `OfferedOptionRefId null`، `OfferedPriceSar null`، `OfferedWaitingDays null`، `NationalityId null`، `CapturedAtUtc`.

## CRM-SW13-FE: الـ Lost modal

select للسبب (OpportunityLoss)، كارت الـ snapshot اللي بيظهر مع `Price` / `WaitingTime` (الخيار متعبي مقدماً من العروض المتشاركة أو نص حر)، ملاحظتين إجباريتين (الخطة بتقف؛ مفيش request بيتلغي، ومفيش refund). لو `transition-gates` قال `hasActiveRequestBlocker`، اعرض الـ blocker banner مع لينك الـ request بدل الفورم.

---

## CRM-SW16-BE: Today (#789)

`GET api/crm/today` · `Crm.Today.View` — لليوزر اللي عامل sign-in بس

```json
{
  "kpis": { "newLeads": 6, "todayTasks": 11, "overdueTasks": 3, "slaAlerts": 4 },
  "newLeads": [ "LeadCardDto…" ],
  "todayTasks": [ "TaskDto… (nearest first)" ],
  "overdueTasks": [ "TaskDto… (oldest overdue first)" ],
  "slaAlerts": [ { "entityType": "Lead", "entityId": "l1...", "title": "نورة الحربي", "sla": { "status": "Escalated", "…": "…" } } ]
}
```

`slaAlerts` مترتبة الـ Escalated قبل الـ Warning. كل قيم الـ SLA جاية من WF-02؛ والـ client ما بيحسبش حاجة. `GET api/crm/today/kpis` بيرجّع `kpis` بس (بيستخدم بعد أي action عشان يعمل refresh للعدّادات).

## CRM-SW16-FE: صفحة Today (#789)

- Route `/crm/today`، الصفحة الافتراضية لليوزرز اللي الـ CRM role الوحيد عندهم sales role.
- الـ Header: تحية، التاريخ بتوقيت الرياض، refresh.
- 4 كروت KPI بتتداس ومربوطة بالليستات بتاعتها؛ inline actions: اتصال (بيفتح log contact)، WhatsApp، إنهاء (log contact لمهام الـ Call)، drawer.
- تاب الـ SLA alerts read-only.
- empty state مميز ("خلصت كل شغلك النهاردة!") وerror state مع retry.

---

## CRM-SW17-BE: سجل نشاط الفريق (#790)

**المصدر:** read model فوق الـ assignment logs، والـ transition logs، والـ contact attempts، وتغييرات المهام، والملاحظات (`crm.CrmActivityEntries`، بيكتبها نفس الـ handlers).

`GET api/crm/activity-log` · `Crm.ActivityLog.View` · `?employeeId=&branchId=&from=&to=&activityType=&service=&relatedRecordType=&search=&skipCount=&maxResultCount=`

```json
{ "items": [{ "id": "ac1...", "occurredAtUtc": "…", "employee": { "id": "u1...", "name": "سارة", "isActive": false },
  "activityType": "StageChanged", "service": "recruitment",
  "record": { "type": "Lead", "id": "l1...", "ref": "L-10422", "customerName": "نورة الحربي" },
  "before": { "stage": "قيد التواصل" }, "after": { "stage": "قيد الرعاية" }, "notes": null }], "totalCount": 812 }
```

`from <= to` (`Crm.Errors.InvalidDateRange`)؛ أقصى مدى 92 يوم. `GET api/crm/activity-log/employees?includeInactive=true` بيغذّي فلتر الموظف (بيشمل الموظفين السابقين اللي ليهم history). Read-only: مفيش أي write endpoint.

## CRM-SW17-FE: الـ Control Tower وسجل النشاط (#790)

- Route `/crm/control-tower` (`Crm.ControlTower.View`). تاب 1: switch بين Leads/Opportunities، heatmap لـ Stage × Rep من `control-tower` (+ عمود Unassigned)، كروت الـ capacity (open/cap، SLA %، متوسط أول رد)، والضغط على خلية ← drill-down list (`columns/{stageId}/cards?ownerId=`) فيها Journey وReassign.
- تاب 2: جدول سجل النشاط، بحث من الـ server، فلاتر (الموظف شامل غير النشطين، الفرع، مدى التاريخ، النوع، الخدمة، نوع الـ record)، بيطبّق الـ query params اللي جاية من لينكات RPT-02 مع banner، وdetail drawer فيه before ← after ولينكات بتراعي الـ permissions.
