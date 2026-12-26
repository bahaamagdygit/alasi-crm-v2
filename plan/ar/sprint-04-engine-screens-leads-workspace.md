# Sprint 4: شاشات المحرك ومساحة شغل الـ leads

**الهدف.** المشرفين يقدروا يحلّوا التكرارات ويرجّعوا الأحداث المستبعدة؛ والـ sales reps يشتغلوا على الـ leads في board/table واحد مع drawer، يضيفوا leads يدوي ويسجلوا كل مكالمة.

**ملفات المصدر:** `Cycle-02/01-ENG-...md` (ENG-05)، `Cycle-03/01-SW-04-06-...md`، `Cycle-03/UI-Brief-Leads-Workspace.md`.
**مرجع الـ UI:** `ui-v2/leads.html` (board بأعمدة بتتطوي، table مجمّع، drawer).
**الكود الموجود:** `PS/crm/src/lib/pages/leads/leads-list` و`lead-details`، `leads.service.ts` (mock mode). وسّعوهم؛ ما تبنوش صفحة leads تانية.

| التاسك | Plane | النوع | الأولوية | النقط | بيعتمد على |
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

## CRM-ENG05-BE: الـ APIs بتاعة مراجعة التكرار، والمستبعد، وإعدادات الأولوية

**جدول `crm.CrmDuplicateReviewTasks`**: `Id`، `CandidateCustomerId`، `ExistingCustomerId`، `InboundEventId null`، `LeadId null`، `MatchKind` (`Phone, Name, PhoneAndName`)، `Status` (`Open, Merged, HouseholdLinked, KeptSeparate`)، `DecidedByUserId`، `DecidedAtUtc`، `MergeAuditJson` (عشان الـ undo)، `RowVersion`.

الـ routes الموجودة `api/crm/leads/match-reviews` هتفضل زي ما هي وهتبقى حقيقية:

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/leads/match-reviews?status=Open&skipCount=&maxResultCount=` | `Crm.Leads.ResolveDuplicates` |
| GET | `api/crm/leads/match-reviews/{id}` | `Crm.Leads.ResolveDuplicates` |
| POST | `api/crm/leads/match-reviews/{id}/decision` | `Crm.Leads.ResolveDuplicates` |
| POST | `api/crm/leads/match-reviews/{id}/undo-merge` | `Crm.Leads.ResolveDuplicates` |

الـ Response بتاع التفاصيل (جنب بعض):

```json
{
  "id": "d1...", "status": "Open", "matchKind": "Phone", "rowVersion": "…",
  "candidate": { "customerId": "c9...", "name": "نورة الحربي", "maskedMobile": "05••••4567", "identityNumber": null, "leadsCount": 1, "requestsCount": 0, "createdAtUtc": "…" },
  "existing":  { "customerId": "c1...", "name": "نوره الحربي", "maskedMobile": "05••••4567", "identityNumber": "10••••789", "leadsCount": 2, "requestsCount": 3, "createdAtUtc": "…" }
}
```

الـ Body بتاع القرار:

```json
{ "decision": "Merge", "primaryCustomerId": "c1...", "rowVersion": "…", "note": "نفس العميلة" }
```

`decision`: `Merge | HouseholdLink | KeepSeparate`. الـ `HouseholdLink` محتاج كمان `relationType` (من SW-03). الـ Merge بينقل الـ leads والـ timeline والـ identities للعميل الأساسي، بيكتب صف audit، وممكن يتعمله undo خلال 30 يوم إلا لو اتعمل طلب على العميل اللي اتدمج بعد الـ merge (`Crm.Errors.MergeUndoNotAllowed`). الـ inbound events اللي مستنية في `PendingBusinessDependency` بتكمّل أوتوماتيك بعد القرار.

**المستبعد (Set-aside)**

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/inbound-events/set-aside?reason=&from=&to=&skipCount=&maxResultCount=` | `Crm.SetAside.Manage` |
| POST | `api/crm/inbound-events/{id}/restore` | `Crm.SetAside.Manage` |

عنصر الليستة: `{ "id", "provider", "reason", "receivedAtUtc", "preview": { "name": "…", "maskedMobile": "…", "textSnippet": "first 80 chars" } }`. الـ Restore = نحطه `Pending` مع flag بيتخطى خطوة التنضيف، وبعدين replay. استرجاع event أقدم من 90 يوم → `Crm.Errors.EventExpired`.

**إعدادات الأولوية**

`GET / PUT api/crm/priority-settings` · `Crm.PrioritySettings.Manage`

```json
{
  "highPriorityThreshold": 50,
  "rules": [{ "code": "ReturningCustomer", "points": 30, "isActive": true }, { "code": "VisaIssued", "points": 25, "isActive": true }],
  "spamKeywords": ["test", "تجربة"],
  "rapidDuplicateWindowMinutes": 10
}
```

الـ Validation: النقط −50..100، الـ threshold 1..200، النافذة 1..1440. التغييرات بتتطبق على الأحداث الجديدة بس.

---

## CRM-ENG05-FE-DUP: تاب ومودال مراجعة التكرار

- الـ saved view "مراجعة التكرار" على board الـ leads بيفتح الليستة؛ كل صف بيفتح المودال اللي بيعرض الاتنين جنب بعض.
- تلات زراير: Merge في الأساسي (تختار أنهي جنب هو الأساسي)، ربط كأسرة (select للعلاقة)، يفضلوا منفصلين. الـ Merge بيطلب تأكيد وبيعرض "can be undone for 30 days".
- بعد القرار العنصر بيختفي من الليستة وعدد الـ view بيتحدث.

## CRM-ENG05-FE-SETASIDE: ليستة المستبعد وصفحة إعدادات الأولوية

- صفحة إعدادات "الأحداث المستبعدة" (`Crm.SetAside.Manage`): فلتر بالسبب، مدى تاريخ، Restore & Replay مع تأكيد.
- صفحة إعدادات "أولوية العملاء" (`Crm.PrioritySettings.Manage`): نقط الـ rules، الـ threshold، chips للكلمات المفتاحية، النافذة.
- الاتنين يتضافوا في `menu.ts` تحت إعدادات الـ CRM بالـ permissions بتاعتهم والـ labels في الـ locale parts الاتنين.

---

## CRM-SW04-FE-BOARD: board الـ leads (#767)

**إيه المطلوب.** إعادة بناء `leads-list` كـ board الـ v2:
- شريط الـ saved views من `savedViewCounts`؛ تابات الـ scope من `access/me`.
- شريط الـ funnel: segment لكل عمود فيه العدد وعدد المتأخرين في الـ SLA؛ الضغط عليه بيفلتر على الـ stage دي.
- toggle للكثافة compact/comfortable؛ فلتر الخدمة؛ بحث (على السيرفر).
- الأعمدة من `GET board` (عمرها ما تبقى hard-coded)؛ كل عمود ليه sort خاص بيه و"load more" (`columns/{stageId}/cards`).
- أعمدة بتتطوي، وبتتفتكر لكل يوزر في `localStorage` (جوه try/catch)، الافتراضي مطوي: Closed.
- الكارت (3 سطور): checkbox، الاسم، VIP/flag، القيمة والـ score؛ الخدمة + الاستفسار، خط جانبي للـ SLA (أحمر/أصفر بس لما يكون متأخر)، المحاولات `2/3`؛ avatar الـ owner، الخطوة الجاية أو "بدون متابعة"، quick actions (اتصال، واتساب، تاسك، نقل).
- Drag and drop: نكلم `transition-gates`؛ لو `requiredModal != None` نفتح المودال ده؛ غير كده `PATCH stage` بشكل optimistic مع toast للـ undo؛ لو رجع `422`/`409` نعمل roll back ونعرض رسالة الـ backend.
- Realtime: `CrmLeadCreated`، `CrmLeadAssigned`، `CrmSlaChanged`، `CrmEntityStageChanged` بيحدّثوا الكارت المتأثر وملخص العمود من غير reload للـ board.

**معايير القبول**
- مفيش اسم stage أو id في كود الـ frontend.
- السحب لعمود مش مسموح مستحيل (`allowedTargetStageIds`).
- مكان الـ scroll بيتحفظ لما الـ drawer يتفتح ويتقفل.

## CRM-SW04-FE-TABLE: table مجمّع حسب الـ stage وأكشنز جماعية

- نفس البيانات والفلاتر بتاعة الـ board؛ جروب واحد قابل للطي لكل stage (بيشارك حالة الطي مع الـ board)، وهيدر الجروب فيه العدد وعدد المتأخرين في الـ SLA.
- الأعمدة: العميل، الخدمة/الاستفسار، الـ owner، pill الـ SLA، المحاولات، المصدر، تاريخ الإنشاء، الخطوة الجاية.
- شريط الأكشنز الجماعية: Reassign (`Leads.BulkActions` + `Leads.Reassign`)، Close (`Leads.BulkActions` + `Leads.Close`). بيعرض الفشل لكل عنصر من الـ response.
- Export Excel بس لما `canExport`.

## CRM-SW04-BE: أعداد الـ saved views والأكشنز الجماعية على الـ leads

`POST api/crm/leads/bulk/reassign` · `Crm.Leads.BulkActions` + `Crm.Leads.Reassign` · `X-Idempotency-Key`

```json
{ "items": [{ "leadId": "l1...", "rowVersion": "…" }], "newOwnerId": "u2...", "reason": "توزيع أحمال" }
```

`POST api/crm/leads/bulk/close` · `Crm.Leads.BulkActions` + `Crm.Leads.Close` — `{ "items": […], "closureReasonId": "lr3...", "notes": null }`

الاتنين بيرجّعوا `{ "succeeded": [], "failed": [{ "id", "code" }] }`؛ بحد أقصى 200 عنصر (`Crm.Errors.BulkLimitExceeded`). `GET api/crm/leads/export` (`Crm.Export`) بيرجّع الفلتر الحالي كـ `.xlsx`، مع إخفاء الحقول حسب permissions اللي طالبه.

## CRM-SW04-FE-DRAWER: الـ drawer الجانبي للـ lead

التابات:
1. **التاريخ: كروت بأسهم** — `GET journey`، toggle رأسي/أفقي، مدة البقاء، ألوان الأسهم (عادي، تحويل، رجوع برتقالي، سيستم رمادي).
2. **نظرة عامة والاستفسار** — بلوك العميل (حقول masked)، المصدر/الـ campaign، ملخص الاستفسار، الـ SLA وأسباب الأولوية، وزراير النقل المسموحة بس.
3. **التأهيل والـ nurturing** — إجابات الـ ADM-06 مع تمييز الحقول الناقصة؛ كارت الـ nurturing لما يكون في Nurturing (S5).
4. **التاسكات والـ timeline** — `crm-tasks-panel` (S5) ولينك لـ Customer 360.
"Expand to full page" بيفتح `lead-details` بنفس التابات.

`GET api/crm/leads/{id}` (route موجود) بيرجّع بيانات هيدر الـ drawer: حقول الكارت + تفاصيل `customer` (masked) + `qualificationAnswers[]` + `nurturing` (أو null) + `rowVersion`.

---

## CRM-SW05-FE: فورم الـ lead اليدوي (#768)

- مودال من "+ إضافة Lead"؛ زرار "من واتساب" بيفتحه متعبّي مسبقاً بالمصدر والقناة WhatsApp.
- الحقول والـ validation بالظبط زي CRM-ENG-INTAKE-BE؛ الموبايل بكود الدولة؛ "search existing customers" بيكلم `customer-matches` ويخلّي اليوزر يختار واحد.
- مفيش inputs للأولوية أو الحالة أو الـ SLA.
- checkbox "Assign to me" بيظهر بس مع `BranchVisit` / `WalkIn` ولما اليوزر يكون rep في الفرع المختار.
- الفرع بيتختار أوتوماتيك لما اليوزر يكون ليه فرع واحد.
- زرار الحفظ disabled وهو بيبعت؛ بيانات الفورم بتفضل موجودة لو حصل خطأ؛ رسالة نتيجة حسب الـ `outcome` (5 نصوص، باللغتين).

---

## CRM-SW06-BE: محاولات التواصل (#772)

**جدول `crm.CrmContactAttempts`**: `Id`، `CustomerId`، `LeadId null`، `TaskId null`، `Channel` (`PhoneCall, WhatsApp`)، `Direction null` (`Incoming, Outgoing`)، `ContactedAtUtc`، `Outcome` (`Contacted, NoAnswer, CallBackLater, WrongNumber`)، `NextFollowUpAtUtc null`، `Notes nvarchar(1000) null`، `CreatedByUserId`، `IdempotencyKey`.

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

**القواعد**
- `contactedAtUtc` ≤ دلوقتي (ساعة السيرفر) وإلا `Crm.Errors.ContactDateInFuture`.
- `direction` مطلوب لما `channel = PhoneCall`.
- `Contacted`: الـ lead بيروح لـ Contacting لو كان New / No Answer؛ تايمر أول رد بيقف؛ عمره ما يتأهل أوتوماتيك.
- `NoAnswer`: العداد +1؛ لو أقل من الحد الأقصى → تاسك المحاولة الجاية على فترة الـ ADM-09؛ لو وصل الحد الأقصى → يتنقل لـ Nurturing (السبب `NoAnswer`)، و`nextFollowUpAtUtc` مطلوب (`Crm.Errors.NextFollowUpRequired`). عمره ما يتقفل.
- `CallBackLater`: `nextFollowUpAtUtc` مطلوب ولازم يكون في المستقبل.
- `WrongNumber`: `notes` مطلوبة؛ بيقفل الـ lead بسبب سيستم `WrongContactData`؛ موبايل العميل ما بيتغيرش.
- من غير `leadId` (من ملف العميل) بيتكتب entry في الـ timeline بس؛ مفيش تغييرات على الـ lead.
- مع `taskId` (تاسك Call) التاسك بيتقفل في نفس الـ transaction؛ نفس التاسك ما ينفعش يتسجل مرتين (`Crm.Errors.TaskAlreadyCompleted`).

## CRM-SW06-FE: مودال تسجيل التواصل (#772)

- `LogContactAttemptModal` مشترك بوضعين: من ملف العميل (الـ lead المرتبط اختياري، ومش متختار مسبقاً) ومن كارت lead/drawer/تاسك Call (العميل والـ lead read-only، وشريط المحاولات `2/3`).
- التاريخ والوقت الافتراضي دلوقتي؛ الـ picker ما ينفعش يختار المستقبل.
- حقول بتتغير حسب النتيجة: معلومة تاريخ المحاولة الجاية (No Answer تحت الحد الأقصى)، تحذير Nurturing + تاريخ مطلوب (عند الحد الأقصى)، تاريخ مستقبلي مطلوب (Call back later)، notes مطلوبة + تأكيد (Wrong number).
- بعد الحفظ: الكارت يتحدث من الـ response (الـ stage، المحاولات) من غير reload للـ board.
