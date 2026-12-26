# Sprint 8: الحملات والإشعارات

**الهدف.** التسويق بيشغّل حملات بموافقة، وحدود أمان للميزانية، ومصروف يدوي، وROAS حقيقي من مدفوعات المالية المؤكدة؛ الصفقات الخسرانة بترجع عن طريق الـ win-back؛ والـ 22 إشعار بتوع الـ CRM بيشتغلوا على `Alasi.Messaging` الموجود.

**ملفات المصدر:** `Cycle-06/01-Epic-06-07-...md`، `Cycle-06/UI-Brief-AfterSale-and-Reports.md`.
**مرجع الـ UI:** `ui-v2/growth.html` (تاب الحملات).
**ملفات البيزنس:** لسه مفيش صفحة في alasi-docs بتغطي الحملات أو كتالوج الإشعارات؛ كل قاعدة تحت "موجودة في ملف التصميم بس" (فجوة في التوثيق لازم تتعرض على مسؤول الـ docs).

| التاسك | النوع | الأولوية | النقط | بيعتمد على |
|---|---|---|---|---|
| CRM-CMP-BE | BE | High | 8 | CRM-ADM02-BE, CRM-LNK02-BE |
| CRM-CMP-SPEND-BE | BE | High | 5 | CRM-CMP-BE, CRM-LNK06-07-BE |
| CRM-CMP-FE | FE | High | 8 | CRM-CMP-BE, CRM-CMP-SPEND-BE |
| CRM-WINBACK-BE | BE | Medium | 5 | CRM-SW13-BE, CRM-SW14-BE |
| CRM-WINBACK-FE | FE | Low | 2 | CRM-WINBACK-BE |
| CRM-NTF-BE | BE | High | 8 | CRM-WF02-BE, CRM-SW14-BE |
| CRM-NTF-FE | FE | Medium | 3 | CRM-NTF-BE |
| CRM-S8-QA | QA | Medium | 3 | كل اللي فوق |

---

## CRM-CMP-BE: الحملات، والـ keys، والـ lifecycle، والموافقة

**الجداول**

| الجدول | الأعمدة الأساسية |
|---|---|
| `crm.CrmCampaigns` | `Id`, `Name nvarchar(150)`, `OwnerUserId`, `ServicesJson` (أو All), `BranchIdsJson` (أو All), `ChannelsJson`, `StartDate`, `EndDate`, `BudgetSar` (≥ 0), `TargetLeads` (> 0), `Status`, `RejectReason null`, `CancelReason null`, `ApprovedByUserId null`, `ApprovedAtUtc null`, `EvaluationEndsOn`, `IsPriority`, `RowVersion` |
| `crm.CrmCampaignKeys` | `Id`, `CampaignId`, `KeyType` (`Utm, DiscountCode, AdId`), `Value nvarchar(128)` |

`Status`: `Draft → PendingApproval → (Rejected → Draft) | Scheduled → Active ⇄ Paused → Completed → Evaluated`؛ و`Cancelled` من أي حالة مش نهائية مع سبب. `Active` و`Completed` بيتحطوا بـ job يومي على `StartDate` / `EndDate`؛ و`Evaluated` بعد نافذة التقييم اللي مدتها 60 يوم.

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/campaigns?status=&ownerId=&from=&to=&skipCount=&maxResultCount=` | `Crm.Campaigns.View` |
| GET | `api/crm/campaigns/{id}` | `Crm.Campaigns.View` |
| POST | `api/crm/campaigns` | `Crm.Campaigns.Create` |
| PUT | `api/crm/campaigns/{id}` | `Crm.Campaigns.Edit` |
| POST | `api/crm/campaigns/{id}/submit` | `Crm.Campaigns.Edit` |
| POST | `api/crm/campaigns/{id}/approve` | `Crm.Campaigns.Approve` |
| POST | `api/crm/campaigns/{id}/reject` | `Crm.Campaigns.Approve` |
| POST | `api/crm/campaigns/{id}/pause` · `/resume` | `Crm.Campaigns.Edit` |
| POST | `api/crm/campaigns/{id}/cancel` | `Crm.Campaigns.Edit` |

الـ body بتاع الإنشاء:

```json
{
  "name": "رمضان 2027 — استقدام الفلبين",
  "ownerUserId": "u5...",
  "services": ["recruitment"], "branchIds": null, "channels": ["Meta", "Google"],
  "startDate": "2027-02-18", "endDate": "2027-03-19",
  "budgetSar": 40000.00, "targetLeads": 600, "isPriority": true,
  "keys": [{ "keyType": "Utm", "value": "ramadan27_ph" }, { "keyType": "DiscountCode", "value": "RAMADAN27" }]
}
```

الـ body بتاع الرفض `{ "reason": "الميزانية أعلى من خطة الربع" }`؛ والـ body بتاع الإلغاء `{ "reason": "…" }`.

**القواعد**
- `endDate >= startDate`؛ `budgetSar >= 0` (الحملات الـ organic مسموحة)؛ `targetLeads > 0`.
- قيمة الـ key الواحدة مينفعش تبقى تبع حملتين متداخلين وهما في حالة active → `409 Crm.Errors.CampaignKeyInUse` مع `data.campaignId`.
- تغيير `budgetSar` في حملة معتمدة بيرجّعها لـ `PendingApproval` (`data.requiresReapproval: true`).
- الـ approver مينفعش يوافق على حملته هو (`Crm.Errors.SelfApprovalNotAllowed`).

---

## CRM-CMP-SPEND-BE: المصروف اليدوي والأرقام اللايف

**جدول `crm.CrmCampaignSpends`**: `Id`، `CampaignId`، `SpendDate`، `AmountSar` (> 0)، `Channel`، `Notes`، `CreatedByUserId`، `RowVersion`.

`POST api/crm/campaigns/{id}/spends` · `Crm.Campaigns.LogSpend` — `{ "spendDate": "2027-02-25", "amountSar": 3200.00, "channel": "Meta", "notes": null }`
`GET api/crm/campaigns/{id}/spends`، `DELETE api/crm/campaigns/{id}/spends/{spendId}` (نفس الـ permission، وبس خلال 7 أيام).

المصروف اللي هيعدّي الميزانية → `422 Crm.Errors.SpendExceedsBudget`؛ واللي بينادي لازم يرفع الميزانية الأول (إعادة موافقة). عند 80% مدير التسويق بيوصله إشعار مرة واحدة لكل حملة (إشعار #18).

`GET api/crm/campaigns/{id}/metrics` · `Crm.Campaigns.View`

```json
{
  "spendSar": 32500.00, "budgetSar": 40000.00, "budgetUsedPercent": 0.81,
  "leads": 540, "paidRequests": 41,
  "cplSar": 60.19, "conversionRate": 0.076, "cpaSar": 792.68,
  "confirmedPaidSar": 698000.00, "confirmedRefundsSar": 33000.00, "netRevenueSar": 665000.00,
  "roas": 20.46, "isInEvaluationWindow": true, "lastCalculatedAtUtc": "…"
}
```

المعادلات: CPL = المصروف ÷ الـ leads؛ التحويل = الطلبات المدفوعة ÷ الـ leads؛ CPA = المصروف ÷ الطلبات المدفوعة؛ صافي الإيراد = الفواتير المدفوعة المؤكدة − الـ refunds المؤكدة ورجوعات الضمان؛ ROAS = صافي الإيراد ÷ المصروف. القسمة على صفر → `null`، عمرها ما تبقى 0. الـ leads اللي بتيجي خلال 7 أيام بعد `EndDate` بتتحسب. قيم المالية المؤكدة بس (LNK-05/07).

---

## CRM-CMP-FE: تاب الحملات

- تاب الحملات في `growth.html` جوه `PS/crm` (route `/crm/growth`، `Crm.Campaigns.View`).
- شريط KPI (الحملات الـ active، المصروف، الـ leads، الـ ROAS)، وكارت موافقات لـ `Crm.Campaigns.Approve` (موافقة / رفض مع سبب)، وجدول الحملات (status pill، الـ keys، bar الميزانية مع علامة 80%، الـ leads، المدفوع، صافي الإيراد، الـ ROAS).
- drawer للإنشاء/التعديل فيه editor للـ keys؛ بيعرض `CampaignKeyInUse` على صف الـ key؛ وتغيير الميزانية في حملة معتمدة بيحذّر إنها محتاجة إعادة موافقة.
- مودال المصروف اليدوي؛ ورسالة `SpendExceedsBudget`.

---

## CRM-WINBACK-BE: الـ win-back الليلي والـ nurture لحالات انتظار التأشيرة

- **Job الـ win-back (كل ليلة):** لكل Lost snapshot عليه mapping `Price` أو `WaitingTime` (آخر 180 يوم)، قارن بسعر الكتالوج الحالي / أيام الوصول المتوقعة لنفس الخدمة والجنسية. لو فيه تحسن أعلى من الحد (الإعدادات: `priceDropPercent` الافتراضي 10، `waitingDropDays` الافتراضي 14) → تاسك متابعة للـ owner (النوع `Call`، العنوان "فرصة استرجاع")، أو رسالة template لو العميل عنده marketing opt-in ومش suppressed. مرة واحدة لكل snapshot لكل تحسن.
- **الـ nurture لحالات انتظار التأشيرة:** رسالة تذكير بعد الدخول في Nurturing بـ `VisaPending`، وتاسك على `ExpectedVisaDate`.
- `GET api/crm/winback/candidates?from=&to=` · `Crm.Campaigns.View` → `{ items: [{ opportunityId, customerName, lostReason, offeredPriceSar, currentPriceSar, offeredWaitingDays, currentWaitingDays, taskId }] }`.
- `GET / PUT api/crm/winback/settings` · `Crm.Campaigns.Edit`.

## CRM-WINBACK-FE

كارت win-back على تاب الحملات (العدد من ليلة امبارح، ولينك لليستة فيها التاسكات اللي اتعملت).

---

## CRM-NTF-BE: 22 إشعار في Alasi.Messaging

سجّل الـ templates (AR/EN، قابلة للتعديل) والـ triggers في كتالوج الرسايل الموجود. مفيش notification engine جديد.

**الموظفين (in-app دايماً، والإيميل اختياري):**

| # | Code | المُشغّل | المستلم |
|---|---|---|---|
| 1 | `CRM_LEAD_ASSIGNED` | الـ lead اتسند | الـ owner الجديد |
| 2 | `CRM_LEAD_UNTOUCHED` | lead عادي من غير تواصل 30 / 60 دقيقة | الـ owner / الـ supervisor |
| 3 | `CRM_LEAD_UNTOUCHED_HIGH` | lead أولويته عالية 15 / 30 دقيقة | الـ owner / الـ supervisor |
| 4 | `CRM_UNASSIGNED_QUEUE` | lead في طابور غير المسندين | الـ supervisor، **بيتبعت فوراً حتى بعد مواعيد العمل** |
| 5 | `CRM_LEAD_REASSIGNED` | إعادة إسناد | الـ owner القديم + الجديد |
| 6 | `CRM_DUPLICATE_REVIEW` | تاسك مراجعة اتعمل | الـ supervisor |
| 7 | `CRM_TASK_DUE` | تاسك ميعادها جه / متأخرة (+1 يوم عمل) | المسؤول عن التاسك |
| 8 | `CRM_NURTURING_DUE` | ميعاد الرجوع من الـ nurturing | الـ owner |
| 9 | `CRM_OPP_STALLED` | opportunity واقفة 3 / 7 أيام عمل | الـ owner / الـ supervisor |
| 10 | `CRM_OPP_WON` | Won من المالية | الـ owner + الـ supervisor |
| 11 | `CRM_CV_HOLD_EXPIRED` | حجز الـ 24 ساعة خلص | الـ owner |
| 12 | `CRM_REQUEST_STUCK` | تصعيد SLA-02 | مدير القسم + CS |
| 13 | `CRM_DELIVERY_DELAYED` | تأخير / إلغاء في اللوجستيات | CS |
| 14 | `CRM_CHECKIN_DUE` | متابعة الضمان 7/30/60/85 | موظف CS |
| 15 | `CRM_LOW_RATING` | تقييم 1–2 | supervisor الـ CS |
| 16 | `CRM_AT_RISK` | العميل اتعلّم At Risk | supervisor الـ CS |
| 17 | `CRM_LEASE_RENEWAL_OPENED` | تجديد إيجار اتفتح | الـ owner |
| 18 | `CRM_CAMPAIGN_BUDGET_80` | المصروف ≥ 80% | مدير التسويق |
| 19 | `CRM_CAMPAIGN_PENDING_APPROVAL` | حملة اتبعتت للموافقة | مدير التسويق |

**العميل (SMS/إيميل في المرحلة الأولى، وواتساب template بعد الربط):** `CRM_SURVEY` (بحد أقصى مرة كل 14 يوم)، `CRM_PUBLIC_REVIEW_LINK` (بعد ما الضمان يعدّي، من غير شرط على التقييم، D-03)، `CRM_DELAY_NOTICE` (بيبعته الـ CS من تاسك التأخير).

**القواعد:** بعد مواعيد العمل الإشعار بيستنى لحد بداية الشيفت اللي بعده (ماعدا #4)؛ مفتاح الـ deduplication `(code, entityId, level)`؛ المستلم البديل supervisor الفرع → الإدارة لما الـ role المستهدف يكون فاضي في الفرع؛ deep link للسجل في كل إشعار للموظفين؛ suppression للعملاء اللي في الـ blacklist/موقوفين/عاملين opt-out (الرسايل التشغيلية الإجبارية من إسناد مش بتتأثر).

**عقد الـ payload (in-app):**

```json
{ "code": "CRM_LEAD_ASSIGNED", "titleAr": "تم إسناد عميل محتمل جديد", "bodyAr": "نورة الحربي — استقدام", "deepLink": "/crm/leads?open=l1...", "entityType": "Lead", "entityId": "l1...", "createdAtUtc": "…" }
```

## CRM-NTF-FE

الـ deep links بتفتح الـ board ومعاه الـ drawer (`?open=`)؛ templates الـ CRM بتظهر في شاشة templates الرسايل الموجودة (category "CRM")؛ وأيقونات جرس الإشعارات لكل مجموعة codes.

---

## CRM-S8-QA

الـ lifecycle بتاع الحملة شامل إعادة الموافقة ومنع الموافقة على النفس؛ تفرّد الـ keys؛ الـ ROAS مع refund متأخر بعد ما الحملة اتقفلت؛ الـ win-back يشتغل مرتين → تاسك واحدة؛ الانتظار بعد مواعيد العمل مع استثناء #4؛ الـ dedup.
