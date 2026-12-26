# Sprint 7: ربط إسناد وواتساب

**الهدف.** الـ CRM يترِبط بطلبات إسناد والمالية من غير ما يوقفهم أبداً: إنشاء الطلب بضغطة واحدة، ربط أوتوماتيك لطلبات الخدمة الذاتية، الـ Won وإلغاؤه من المالية المؤكدة بس، الـ attribution، أحداث ما بعد التسليم على الـ timeline، ورسايل واتساب بتغذّي الـ engine.

**ملفات المصدر:** `Cycle-05/01-LNK-03-to-10-...md`، `Cycle-05/02-WA-Bridge-...md`.
**ملفات البيزنس:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (الجسر مع طلبات إسناد و`Sales`) و`04-channels-and-whatsapp.md` (حالة واتساب الأساسية) — الاتنين review. الصفحة بتذكر `#997` و`#999` و`#1000` على branches لسه متعملهاش merge؛ WA-02 مستنياهم على `develop`.
**بداية بالتوازي:** CRM-G08-BE وCRM-LNK10-BE محتاجين S3 بس، وممكن يبدأوا في S5/S6 لو فيه backend developer فاضي.

| التاسك | Plane | النوع | الأولوية | النقط | بيعتمد على |
|---|---|---|---|---|---|
| CRM-G08-BE | – | BE | Urgent | 5 | – |
| CRM-LNK10-BE | #844 | BE | Urgent | 8 | CRM-ENG01-BE |
| CRM-LNK03-BE | #811 | BE | High | 5 | CRM-SW11-BE |
| CRM-LNK03-FE | #811 | FE | High | 5 | CRM-LNK03-BE |
| CRM-LNK04-BE | #812 | BE | High | 5 | CRM-LNK10-BE |
| CRM-LNK04-FE | #812 | FE | High | 5 | CRM-LNK04-BE |
| CRM-LNK05-BE | #813 | BE | Urgent | 8 | CRM-G08-BE, CRM-LNK10-BE |
| CRM-LNK06-07-BE | #814, #834 | BE | High | 5 | CRM-LNK05-BE, CRM-LNK02-BE |
| CRM-LNK08-09-BE | #839, #843 | BE | Medium | 5 | CRM-LNK10-BE, CRM-G08-BE |
| CRM-WA02-BE | – | BE | High | 5 | CRM-ENG01-BE، وواتساب `#1000` يكون اتعمله merge |
| CRM-WA03-BE | – | BE | Medium | 5 | CRM-WA02-BE |
| CRM-WA-FE | – | FE | Medium | 2 | CRM-WA02-BE |

---

## CRM-G08-BE: الحدثين الناقصين في الـ backend وقارئ الـ ledger

1. اعمل raise لـ `SponsorshipTransferStatusReachedEvent { requestId, tenantId, statusCode, occurredAtUtc }` في موديول SponsorshipTransfer (نفس شكل `RecruitmentStatusReachedEvent`).
2. اعمل raise لـ `ConfirmedWorkerReturnInWarrantyEvent { replacementRequestId, originalRequestId, customerId, occurredAtUtc }` في `ConfirmWorkerReturnCommandHandler`.
3. ضيف `ISalesLedgerReader` في `Sales.Application.Contracts`: `GetConfirmedServicePaymentsAsync(requestId)` → `[{ paymentId, amountSar, confirmedAtUtc, kind (Payment|Refund) }]`.

الـ producers بيعملوا raise للحدث بس؛ مفيش أي كود CRM بيشتغل جوه الـ transaction بتاعتهم غير صف الـ outbox بتاع LNK-10.

---

## CRM-LNK10-BE: طبقة الاعتمادية للـ integration events (#844)

**جدول `crm.CrmIntegrationEvents`**: `Id`، `SourceModule`، `EventType`، `SourceEventId`، unique `(SourceModule, EventType, SourceEventId)`، `PayloadJson`، `OccurredAtUtc` (الأصلي)، `Status` (`Pending, Processed, PendingBusinessDependency, TechnicalFailure, Ignored`)، `DependencyKey null`، `Attempts`، `NextAttemptAtUtc`، `LastError` (من غير PII).

- الـ producers (MediatR handlers في Recruitment وLaborLeasing وSponsorshipTransfer وSales وHousing وLogistics وComplaints) بيضيفوا صف واحد جوه الـ transaction بتاعتهم. مفيش exception، ومفيش HTTP call.
- الـ Worker: بيعالج بترتيب `OccurredAtUtc`؛ dedup على أثر البيزنس (مثلاً لو الـ Won متسجل قبل كده → skip)؛ حماية من الترتيب الغلط (بيقرا الحالة الحالية قبل ما يغيّر أي حاجة).
- `PendingBusinessDependency` بيكمّل لما الـ dependency بتاعته تتحل (مثلاً مراجعة duplicate اتاخد فيها قرار).
- `TechnicalFailure`: retry بشكل exponential، وبعدين dead-letter alert للأدمنز.
- `Ignored`: tenant معندوش CRM، أو حدث أقدم من تاريخ بداية الـ CRM عند الـ tenant.

`GET api/crm/integration-events?status=&eventType=&from=&to=` · `Crm.SetAside.Manage` (لحل مشاكل الأدمن) و`POST api/crm/integration-events/{id}/retry`.

---

## CRM-LNK03-BE: إنشاء طلب إسناد من opportunity (#811)

`GET api/crm/opportunities/{id}/request-handoff` · `Crm.Opportunities.CreateRequest`

```json
{ "requestType": "Recruitment", "customerId": "c1...", "customerIsDraft": true, "missingCustomerFields": ["identityNumber", "city"],
  "prefill": { "nationalityId": "ph", "professionId": "housemaid", "selectedCvId": "cv2", "visaOwnerCustomerId": "c4...", "customerSourceCode": "META", "salesEmployeeId": "u1..." },
  "returnUrl": "/crm/opportunities?open=o7..." }
```

`requestType`: `Recruitment | LaborLeasing | SponsorshipTransfer | LeaseRenewal`. الـ create command بتاع كل موديول طلبات بيقبل `crmOpportunityId` اختياري؛ لو نجح بيكتب الـ outbox event `RequestCreatedFromCrm`، وLNK-10 بيربط `RequestId ↔ OpportunityId` (`crm.CrmRequestLinks`: `OpportunityId`، `RequestType`، `RequestId`، `LinkedBy` (`Handoff, AutoMatch, Review, AutoCreated`)، `LinkedAtUtc`، `UnlinkedAtUtc null`) وبينقل الـ opportunity لـ RequestCreated.

الأخطاء: `Crm.Errors.RequestAlreadyLinked` (409)، `Crm.Errors.CustomerIncomplete` (422 مع `missingCustomerFields`).

## CRM-LNK03-FE: تسليم إنشاء الطلب

"إنشاء طلب إسناد" في الـ drawer (لو `allowedActions` فيها `CreateRequest`): لو العميل draft، افتح فورم استكمال بيانات العميل الأول؛ بعدين روح لفورم الطلب الموجود ومعاك الـ prefill (query/state)، وابعت `crmOpportunityId`؛ بعد الحفظ ارجع لـ `returnUrl` والكارت يظهر عليه الـ REQ chip.

---

## CRM-LNK04-BE: ربط أوتوماتيك لطلبات الخدمة الذاتية (#812)

لما ييجي `RequestCreated` من الويب أو الأبلكيشن أو الداشبورد من غير `crmOpportunityId`:
- المرشحين: الـ opportunities المفتوحة للعميل المتعاقد (أو household link متسجل كطرف متعاقد)، نفس الخدمة، ومفيش طلب مربوط active.
- مرشح واحد → اربط، وانقل لـ RequestCreated.
- 2 أو أكتر → ضيّق بالـ CV/الاختيار المختار؛ لو لسه 2 أو أكتر → اعمل `CrmAssociationReviewTask`.
- 0 → اعمل direct opportunity أوتوماتيك (`origin = OperationalIntegration`)، مربوطة، ومن غير ما ADM-06 يكون مطلوب.

**جدول `crm.CrmAssociationReviewTasks`**: `Id`، `RequestType`، `RequestId`، `CandidateOpportunityIdsJson`، `Status` (`Open, Linked, DirectCreated`)، `DecidedByUserId`، `DecidedAtUtc`، `RowVersion`.

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/association-reviews?status=Open` | `Crm.Leads.ResolveDuplicates` |
| GET | `api/crm/association-reviews/{id}` | نفسه |
| POST | `api/crm/association-reviews/{id}/decision` | نفسه |

التفاصيل: ملخص الطلب (الرقم، الخدمة، الاختيار المختار، اتعمل من فين) + الـ opportunities المرشحة (الرقم، الـ owner، الـ stage، الاختيار المختار، آخر نشاط). الـ body بتاع القرار: `{ "decision": "LinkTo", "opportunityId": "o7...", "rowVersion": "…" }` أو `{ "decision": "CreateDirect" }`.

## CRM-LNK04-FE: شاشة مراجعة الربط (G-05)

ليستة للـ supervisor (saved view جديد "مراجعة الربط" على board الـ opportunities + badge في الـ Control Tower) ومودال مقارنة: الطلب في ناحية، وكروت المرشحين في الناحية التانية، و"اربط بهذه الفرصة" لكل مرشح أو "أنشئ فرصة مباشرة".

---

## CRM-LNK05-BE: مزامنة مدفوعات المالية (#813)

`FinancePaymentSync` بيتعامل مع أحداث الدفع والـ refund والـ warranty-return والـ void عن طريق LNK-10، وبينادي الـ gateway بـ `ActorKind.Finance`.

| الحدث | الأثر |
|---|---|
| أول دفعة خدمة مؤكدة مستوفية للشروط | الـ opportunity → Won (مرة واحدة)، `WonAtUtc` بيتسجل، `ConfirmedServicePaymentsSar` بيتحدث |
| الأقساط اللي بعد كده | المبالغ بتتحدث؛ الـ Won مبيتكررش؛ عداد التكرار مبيتغيرش |
| refund مؤكد أعلى من حد الإلغاء بتاع الخدمة | Won → Lost مرة واحدة (سبب سيستم `Refund`)، و`WonAtUtc` الأصلي بيفضل زي ما هو |
| رجوع مؤكد في فترة الضمان | Won → Lost فوراً (سبب سيستم `WarrantyReturn`)؛ وأي refund بعد كده بيحدّث المبالغ بس |
| void قبل الدفع | فك ربط الطلب، والـ opportunity ترجع للـ stage المفتوح اللي كانت فيه قبل كده؛ عمره ما بيلغي بيعة مؤكدة |

الـ drafts وحركات المبيعات لوحدها عمرها ما بتعمل Won. حقول اتضافت للـ opportunity: `WonAtUtc`، `ConfirmedServicePaymentsSar`، `ConfirmedRefundsSar`، `ReversedAtUtc null`.

**SignalR:** `CrmOpportunityWon { opportunityId }`، `CrmOpportunityReversed { opportunityId, reason }`.

---

## CRM-LNK06-07-BE: نسبة موظف المبيعات والحملة (#814, #834)

- **LNK-06:** لما يكون الطلب المربوط مالوش موظف مبيعات، حطّه على الـ owner بتاع الـ opportunity عن طريق `ISalesAttributionSource.ReassignAsync`، بشرط إن الـ owner عنده sales employee profile active والفترة المالية مفتوحة. موظف المبيعات الموجود عمره ما بيتغير.
- **LNK-07:** الحملة لطلب مدفوع، أول تطابق هو اللي بيكسب: (1) حملة أول lead في الـ opportunity، (2) كود الخصم على الطلب، (3) آخر UTM صالح خلال 7 أيام بعد نهاية الحملة، (4) `Unattributed`. بيتخزن كـ `CampaignId` و`AttributionRule` (`FirstLead, PromoCode, LateUtc, Unattributed`) على الـ request link. المدفوعات المتأخرة والـ refunds بتحدّث صافي إيراد الحملة حتى بعد ما تتقفل.

---

## CRM-LNK08-09-BE: أحداث الـ lifecycle وما بعد التسليم (#839, #843)

كل حدث بيكتب صف في `CrmTimelineEntries` (عنوان قصير، من غير تفاصيل داخلية)، وفي الأماكن المذكورة بيبدأ أثر في الـ CRM.

| الحدث | الأثر في الـ CRM |
|---|---|
| العميل اتسجل (draft → full) | العميل `IsDraft = false` |
| الطلب وصل لـ stage (الـ 3 خدمات كلهم) | timeline |
| حجز الـ CV لمدة 24 ساعة في الاستقدام خلص | نفس job انتهاء SW-12 |
| طلب خاص اتسحب | الـ opportunity الخاصة → Lost (سبب سيستم) |
| العامل وصل | timeline |
| العامل اتسلّم (`WorkerHandoverConfirmedEvent`) | حالة العميل `InGuarantee`، وابدأ خطة AFS-02 (S9) |
| فترة تجربة النقل بدأت / خلصت | timeline؛ وAFS-02 بيبدأ مع بداية التجربة |
| الضمان عدّى (check يومي على `WarrantyEndDate`) | حالة العميل `Current`، ولينك التقييم العام (S9) |
| رجوع في فترة الضمان | إلغاء LNK-05 |
| عقد الإيجار بيخلص / اتمد | افتح تجديد إيجار قبل النهاية بـ 14 يوم (S9) |
| شكوى اتفتحت / اتقفلت | تقييم At Risk (S9) |
| تقييم العامل | timeline (تقييم ISNAD، منفصل عن تقييم الـ CRM) |
| دخول / خروج من السكن | عنوان قصير في الـ timeline بس |
| تأخير / إلغاء في اللوجستيات | عنوان قصير + تاسك CS |

---

## CRM-WA02-BE: جسر واتساب والـ coexistence echo

- رسالة واردة من العميل (`#1000`) → inbound event `Provider = WhatsApp` بالموبايل بصيغة E.164، والـ BSUID، و`referral.ctwa_clid` (الـ click id بتاع الـ attribution `ctwa_clid`).
- `smb_message_echoes` (المندوب رد من موبايل البيزنس) وردود الـ inbox → outbound timeline entry؛ أول رد صادر على lead في New بينادي الـ gateway (`ActorKind.CrmEngine`) من New → Contacting، وبيوقف تايمر أول رد؛ وبيوقف بوت WA-03 للمحادثة دي.
- نافذة الـ 24 ساعة بتاعة Meta: النص الحر مسموح بس خلال 24 ساعة من آخر رسالة من العميل؛ بعد كده الـ templates المعتمدة بس (`#999`).
- الـ Suppression: مفيش تسويق للعملاء اللي في الـ blacklist/موقوفين أو اللي عملوا opt-out؛ "توقف" / "STOP" بيشيل الـ marketing opt-in فوراً.

## CRM-WA03-BE: منيو التأهيل الفوري

State machine لكل محادثة جديدة (بس لما مفيش مندوب رد لسه): Service → Nationality → VisaStatus، قابلة للتظبيط لكل tenant (`GET / PUT api/crm/whatsapp/qualification-menu`، `Crm.QualificationFields.Edit`). الإجابات بتتحفظ كإجابات ADM-06 على الـ lead (`filledBy = WhatsAppMenu`) والـ score بيتحسب من جديد. لما بني آدم يستلم المحادثة بتقف فوراً.

## CRM-WA-FE: أكشنز واتساب على الكروت والـ drawer

الـ quick action بتاع واتساب بيفتح محادثة الـ inbox الموجودة للعميل ده (أو `wa.me` كبديل لما الـ tenant معندوش ربط واتساب)؛ الـ timeline في الـ drawer بيعرض الرسايل الواردة/الصادرة live (`CrmTimelineEntryAdded` SignalR)؛ والإجابات اللي المنيو ملاها بيظهر جنبها tag صغير "من واتساب" في تاب التأهيل.
