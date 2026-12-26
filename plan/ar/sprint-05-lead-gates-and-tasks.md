# Sprint 5: بوابات الـ Lead والمهام

**الهدف.** الأربع actions بتاعة الـ Lead (assign، qualify، nurture، close) تشتغل كـ gate modals سريعة من الـ drag and drop أو من الـ drawer، والـ qualify يحوّل الـ Lead لـ opportunity بشكل atomic، وفيه tasks panel واحد بيخدم كل الشاشات.

**ملفات المصدر:** `Cycle-03/02-SW-07-10-...md`، `Cycle-04/02-SW-14-17-...md` (SW-14، SW-15).
**ملفات البيزنس:** alasi-docs `services/crm/01-overview-and-status.md` (الـ Visa Pending مرحلة nurturing، مش خسارة) و `02-settings-and-permissions.md` (ADM-07 تصنيفات الخسارة، ADM-09 الحدود: 3 محاولات، 3 تأجيلات، 180 يوم عمل) — الاتنين حالتهم review؛ والـ baseline بتاع الكود متفق معاهم.

| التاسك | Plane | النوع | الأولوية | النقط | بيعتمد على |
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

## CRM-SW07-BE: إسناد / إعادة إسناد الـ Lead (#773، modal D07)

`GET api/crm/leads/{id}/eligible-owners` · `Crm.Leads.Reassign`

```json
{ "items": [{ "userId": "u2...", "name": "خالد", "openCount": 21, "cap": 40, "isOnShift": true }] }
```

الـ reps النشطين في فرع الـ Lead، من غير الـ owner الحالي، واليوزرز اللي في إجازة بيتعلّم عليهم `isOnShift: false` (لسه ينفع يتختاروا).

`POST api/crm/leads/{id}/assign` · `Crm.Leads.Reassign` · `X-Idempotency-Key`

```json
{ "newOwnerId": "u2...", "reason": "العميل يفضّل التعامل مع خالد", "expectedCurrentOwnerId": "u1...", "rowVersion": "…" }
```

**القواعد:** بينقل المهام المفتوحة بتاعة الـ Lead بس؛ مش بيعمل reset لمؤقتات الـ SLA ولا لعدّاد المحاولات ولا للـ primary owner بتاع العميل؛ بيكتب assignment log؛ وبيبعت notification للـ owner الجديد.

**5 حالات error:** `Crm.Errors.NoEligibleOwners` (400)، `Crm.Errors.OwnerNotEligible` (400، الـ permission أو الفرع اتغيّر)، `Crm.Errors.LeadNotReassignable` (409، مقفول/اتحوّل)، `403` permission، `Crm.Errors.StaleOwner` (409، `expectedCurrentOwnerId` مختلف ← اعمل refresh).

## CRM-SW07-FE: modal الإسناد / إعادة الإسناد

العنوان "إسناد" لو مفيش owner، و"إعادة إسناد" غير كده؛ الـ owner picker جاي من `eligible-owners` (والـ load بيظهر)؛ السبب مطلوب؛ كل error من الـ 5 ليه رسالة خاصة بيه، و`StaleOwner` بيعرض "تحديث".

---

## CRM-SW08-BE: تأهيل الـ Lead والتحويل الـ atomic (#774، modal D02)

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

| `outcome` | المطلوب | النتيجة |
|---|---|---|
| `Qualified` | كل إجابات ADM-06 المطلوبة؛ في الاستقدام `visaStatus != Pending` | الـ Lead ← Closed `Converted`؛ opportunity جديدة (بتورث الإجابات وصاحب التأشيرة والمصدر والحملة والـ owner) في transaction واحدة؛ سهم `convert` في الـ log |
| `VisaPending` (الاستقدام بس) | `expectedVisaDate` في المستقبل | Nurturing بسبب `VisaPending`؛ متابعة في التاريخ ده، ولو جه يوم إجازة بتتنقل لأول فترة عمل بعده (والتاريخ اللي بيظهر ما بيتغيرش) |
| `InterestedNotNow` | `nextFollowUpAtUtc` في المستقبل | Nurturing بسبب `InterestedNotNow` + task |
| `NotInterested` / `NotQualified` | `closureReasonId` (تصنيف `LeadClosure`) | يتقفل فوراً؛ من غير check على ADM-06 |
| `Duplicate` | `originalLeadId` ≠ الـ Lead ده | بيفتح duplicate review (ENG-05)؛ من غير merge |

الـ Response:

```json
{ "lead": { "id": "l1...", "stageId": "s5", "rowVersion": "…" }, "opportunity": { "id": "o7...", "number": "O-2291", "stageId": "o1" }, "duplicateReviewId": null }
```

الـ Errors: `Crm.Errors.QualificationIncomplete` (422 + `missingFields`)، `Crm.Errors.VisaPendingCannotQualify` (422)، `Crm.Errors.WrongLossCategory` (400)، `Crm.Errors.LeadAlreadyConverted` (409).

**SignalR:** `CrmOpportunityCreated { opportunityId, sourceLeadId }`.

## CRM-SW08-FE: modal التأهيل بالـ delta

- بيفتح من الـ drag لـ "مؤهل ← فرصة" أو من زرار الـ drawer؛ وبيحمّل `qualification-form`.
- بيعرض الحقول الناقصة الأول (برتقاني)، والحقول المتعبية مقفولة تحت "بيانات معبأة".
- segmented control للـ outcome؛ الحقول الخاصة بكل outcome بتظهر؛ واختيار صاحب التأشيرة من `visaOwnerCandidates`.
- بعد `Qualified`: toast فيه لينك للـ opportunity الجديدة؛ الكارت بيخرج من العمود؛ والـ journey بيعرض سهم الـ convert.

---

## CRM-SW09-BE: تأجيل الـ Nurturing وتصحيح التاريخ (#775، modals D06)

**جدول `crm.CrmNurturingStates`**: `LeadId` (PK)، `Reason` (`NoAnswer, VisaPending, InterestedNotNow`)، `StartedAtUtc`، `ExpectedVisaDate null`، `ReferenceDate`، `NextDueAtUtc`، `PostponeCount`، `MaxPostpones` (snapshot)، `MaxWorkingDays` (snapshot، 180)، `RowVersion`.

`POST api/crm/leads/{id}/nurturing/postpone` · `Crm.Leads.ManageNurturing`

```json
{ "newDueAtUtc": "2027-01-10T07:00:00Z", "reason": "العميل مسافر", "expectedVisaDate": null, "rowVersion": "…" }
```

`POST api/crm/leads/{id}/nurturing/correct-date` · `Crm.Leads.CorrectFollowUpDate`

```json
{ "correctedDueAtUtc": "2027-01-03T07:00:00Z", "reason": "تم إدخال التاريخ غلط", "rowVersion": "…" }
```

الـ Response (للاتنين): `{ "postponeCount": 2, "maxPostpones": 3, "nextDueAtUtc": "…", "workingDaysElapsed": 44, "workingDaysRemaining": 136, "autoClosed": false }`.

**القواعد**
- التأجيل: `newDueAtUtc` > الـ due الحالي؛ العدّاد +1؛ لما يوصل للـ max الـ Lead بيتقفل بسبب system `Inactive` (`autoClosed: true`).
- تصحيح التاريخ: في المستقبل و≠ الـ due الحالي؛ العدّاد +0؛ السبب مطلوب.
- الـ Job `CrmNurturingAutoCloseJob` (يومي): بيقفل الـ Leads اللي عدّت 180 يوم عمل بسبب `Inactive`.

## CRM-SW09-FE: كارت الـ Nurturing والـ modals

كارت في الـ drawer: السبب، تاريخ البداية، تاريخ التأشيرة المتوقع، bar لأيام العمل اللي عدّت/الباقية، عدّاد التأجيل `1 / 3`، وملاحظة لما تاريخ الـ task يكون مختلف عن الـ reference date (إجازة). الـ Postpone modal بيعرض تحذير لما يكون ده آخر تأجيل مسموح. والـ Correct-date modal بيقول إن العدّاد مش هيتغير، وبيظهر بس مع `CorrectFollowUpDate`.

---

## CRM-SW10: قفل الـ Lead (#776، gate G5)

**BE** `POST api/crm/leads/{id}/close` · `Crm.Leads.Close` · `X-Idempotency-Key`

```json
{ "closureReasonId": "lr3...", "notes": null, "rowVersion": "…" }
```

السبب لازم يكون من تصنيف `LeadClosure` (`Crm.Errors.WrongLossCategory`). بيوقف خطة المتابعة، بيلغي مهام الـ Lead المعلقة، بيوقف مؤقتات الـ SLA، بيحتفظ بسجل التواصل، وما بيلمسش العميل ولا أي records تانية. الـ Leads المقفولة read-only (`Crm.Errors.LeadClosed` على أي write).

`GET api/crm/loss-reasons?category=LeadClosure&isActive=true` (الـ settings API الموجود) بيغذّي الـ select.

**FE** modal من الـ drag لـ "مغلق" أو من الـ drawer: select للسبب (LeadClosure بس)، ملاحظات، الـ warning banner الإجباري ("قفل الـ Lead هيوقف خطة المتابعة ويلغي المهام المعلقة ويوقف مؤقتات الـ SLA، مع الاحتفاظ بسجل التواصل")، وزرار الحفظ disabled وهو بيبعت.

---

## CRM-SW14-BE: الـ Tasks API (#786)

**جدول `crm.CrmTasks`**: `Id`، `CustomerId`، `LeadId null`، `OpportunityId null`، `Type` (`Call, Message, SendCvs, Visit, Other`)، `Title nvarchar(200)`، `Notes nvarchar(1000) null`، `DueAtUtc`، `Status` (`Open, Done, Cancelled`؛ و`Late` محسوبة)، `IsUrgent`، `IsAutomatic`، `PlanInstanceId null`، `PlanStepNo null`، `AssigneeId`، `CompletedAtUtc null`، `CancelReason null`، `RowVersion`.

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/tasks?customerId=&leadId=&opportunityId=&assignee=me&status=&dueFrom=&dueTo=` | `Crm.Tasks.View` |
| POST | `api/crm/tasks` | `Crm.Tasks.Create` |
| PUT | `api/crm/tasks/{id}` (العنوان، الملاحظات؛ اليدوي بس) | `Crm.Tasks.EditManual` |
| POST | `api/crm/tasks/{id}/reschedule` (اليدوي بس) | `Crm.Tasks.RescheduleManual` |
| POST | `api/crm/tasks/{id}/cancel` (اليدوي بس) | `Crm.Tasks.CancelManual` |
| POST | `api/crm/tasks/{id}/complete` | `Crm.Tasks.Complete` |
| POST | `api/crm/tasks/{id}/correct-date` (الأوتوماتيك بس) | `Crm.Tasks.CorrectAutoDate` |

الـ Task DTO:

```json
{ "id": "t1...", "type": "Call", "title": "اتصال متابعة", "notes": null, "dueAtUtc": "…", "status": "Late",
  "isUrgent": false, "isAutomatic": true, "plan": { "instanceId": "p1...", "stepNo": 2 },
  "assignee": { "id": "u1...", "name": "سارة" }, "related": { "leadId": "l1...", "opportunityId": null },
  "allowedActions": ["Complete", "CorrectDate"], "rowVersion": "…" }
```

الترتيب: الـ Open/Late الأول حسب أقرب due؛ والـ urgent متعلّم عليه. الـ Reschedule والـ cancel محتاجين `reason`. إنهاء task من نوع `Call` من خلال الـ endpoint ده ← `Crm.Errors.CallTaskRequiresContactLog` (بيخلص عن طريق `POST contact-attempts` مع `taskId`). تعديل أو إعادة جدولة task أوتوماتيك ← `Crm.Errors.AutomaticTaskLocked`.

## CRM-SW15-BE: الـ instance بتاع خطة المتابعة (#787)

`GET api/crm/follow-up-plans?leadId=|opportunityId=` · `Crm.Tasks.View`

```json
{ "items": [{ "instanceId": "p1...", "templateName": "متابعة عميل جديد", "trigger": "NewLead", "status": "Stopped", "stopReason": "LeadClosed",
  "steps": [{ "stepNo": 1, "type": "Call", "referenceDateUtc": "…", "scheduledDueAtUtc": "…", "taskId": "t1...", "status": "Done" }] }] }
```

`trigger`: `NewLead | ContactOutcome | Qualification | StageEntry`؛ `status`: `Active | Completed | Stopped`.

## CRM-SW14-15-FE: الـ tasks panel المشترك والـ plan panel

- component `crm-tasks-panel` في `PS/crm/src/lib/components/tasks/`، والـ inputs: `customerId` / `leadId` / `opportunityId` / `mode='today'`. بيستخدمه Customer 360، والـ lead drawer، والـ opportunity drawer، وToday.
- فورم إضافة task (النوع، العنوان، الـ due، الملاحظات)؛ الـ actions بتاعة كل صف من `allowedActions` بس.
- الـ Complete على task من نوع Call بيفتح `LogContactAttemptModal` مع `taskId`؛ والـ task بتبقى Done بس بعد ما الـ log يتحفظ.
- modals للـ Reschedule / cancel والسبب مطلوب؛ وcorrect-date modal للمهام الأوتوماتيك (محكوم بـ permission).
- الـ Plan panel تحت المهام: الـ template، الـ trigger، الـ status مع سبب الإيقاف، والـ steps مع الـ reference date قصاد الـ scheduled date.
