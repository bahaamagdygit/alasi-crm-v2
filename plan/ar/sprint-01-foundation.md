# Sprint 1: الأساس والـ permissions

**الهدف.** بعد السبرنت ده، كل شاشة وكل endpoint في الـ CRM هيبقى محمي بـ permission ليها اسم، والحقول الحساسة هتتخفى (masking) على السيرفر، وكل زيارة للموقع أو الأبلكيشن هتحتفظ ببيانات الـ UTM والـ promo لحد ما يتعمل lead أو request.

**ملفات المصدر:** `Cycle-01/01-ADM-02-Permissions-and-Default-Roles.md`، `Cycle-01/02-LNK-02-Web-App-UTM-Attribution.md`.
**الـ Business docs:** alasi-docs `services/crm/02-settings-and-permissions.md` §1.7 (review). الصفحة دي بتوثق permissions الإعدادات بس؛ الـ permissions بتاعة الـ workspace اللي تحت تعتبر "في ملف الديزاين بس" لحد ما الصفحة تتحدث.

| التاسك | Plane | النوع | الأولوية | النقط | بيعتمد على |
|---|---|---|---|---|---|
| CRM-ADM02-BE | #741 | BE | Urgent | 8 | – |
| CRM-ADM02-SEED-BE | #741 | BE | Urgent | 5 | CRM-ADM02-BE |
| CRM-ADM02-FE | #741 | FE | Urgent | 5 | CRM-ADM02-BE |
| CRM-LNK02-BE | #810 | BE | High | 5 | LNK-01 (خلصت) |
| CRM-LNK02-WEB | #810 | FE (customer_web) | High | 3 | CRM-LNK02-BE |
| CRM-LNK02-MOB | #810 | Mobile | High | 3 | CRM-LNK02-BE |
| CRM-S1-QA | #741, #810 | QA | High | 5 | كل اللي فوق |

---

## CRM-ADM02-BE: شجرة permissions الـ CRM، والـ scope، والـ field masking

**المطلوب.** نعرّف شجرة `Permissions.Crm.*` كلها في `CrmPermissionDefinitionProvider` ونطبقها في كل query وcommand في الـ CRM: الـ scope (My / Team / Unassigned / All / MultiBranch)، والـ field masking، وسويتش الـ export.

**شجرة الـ permissions** (كلها على ناحية الـ tenant، مفيش حاجة للـ host):

| المجموعة | المفاتيح |
|---|---|
| العملاء والـ masking | `Crm.Customers.ViewList`, `.ViewFile`, `.ViewContactInfo`, `.ViewIdentityInfo`, `.ViewFinancialSummary`, `.ViewComplaintsAndRatings`, `Crm.Timeline.View`, `.AddNote`, `Crm.HouseholdLinks.View`, `.Add`, `.Remove` |
| الـ Leads | `Crm.Leads.ViewMy`, `.ViewTeam`, `.ViewUnassigned`, `.ViewAll`, `.CreateManual`, `.LogContact`, `.Reassign`, `.Qualify`, `.ManageNurturing`, `.CorrectFollowUpDate`, `.Close`, `.BulkActions`, `.ResolveDuplicates` |
| الـ Opportunities | `Crm.Opportunities.ViewMy`, `.ViewTeam`, `.ViewAll`, `.CreateDirect`, `.PresentOptions`, `.RecordSelection`, `.CreateRequest`, `.CloseLost`, `.BulkActions` |
| التاسكات والمتابعة | `Crm.Tasks.View`, `.Create`, `.EditManual`, `.RescheduleManual`, `.CancelManual`, `.Complete`, `.CorrectAutoDate`, `Crm.Today.View`, `Crm.ActivityLog.View`, `Crm.ControlTower.View` |
| الـ Workflow والإدارة | مفاتيح الإعدادات الموجودة + `Crm.DistributionRules.View/Create/Edit/Delete`, `Crm.SalesTeams.View/Manage`, `Crm.WorkflowDesigner.Manage`, `Crm.SetAside.Manage`, `Crm.PrioritySettings.Manage` |
| الحملات، وما بعد البيع، والتقارير | `Crm.Campaigns.View/Create/Edit/Approve/LogSpend`, `Crm.AfterSale.ManageSettings/ExecuteCheckins/ManageAtRisk`, `Crm.Reports.ViewFunnel`, `Crm.Reports.ViewTeamPerformance`, `Crm.Export`, `Crm.Scope.MultiBranch` |

المفاتيح الموجودة `Crm.Leads.Create`، `.ViewList`، `.ViewDetails`، `.ReviewMatches`، `.Export` هيتغير اسمها لـ `CreateManual`، `ViewMy`، (هتتدمج في مفاتيح الـ view)، `ResolveDuplicates`، `Crm.Export`، مع data migration على الـ permissions اللي اتمنحت قبل كده. (مستنية موافقة، شوف الـ README.)

**قاعدة الـ scope (filter واحد مشترك، `ICrmScopeFilter`).**

| لو عند المستخدم | يشوف |
|---|---|
| `ViewMy` | الـ records اللي فيها `OwnerId = currentUser` |
| `ViewTeam` | الـ records اللي يملكها أعضاء فرق المبيعات بتاعته |
| `ViewUnassigned` | الـ records اللي `OwnerId = null` في الفروع بتاعته |
| `ViewAll` | كل الـ records في الفروع بتاعته |
| + `Scope.MultiBranch` | الفروع اللي فوق بتتوسع لكل فرع المستخدم تابع له؛ من غيرها الفرع الحالي بس |

مفيش أي مفتاح view خالص = `403`. record برة الـ scope = `404`.

**قاعدة الـ masking (خطوة واحدة في الـ serializer، `ICrmFieldMasker`).** بتشتغل على كل CRM DTO قبل ما يخرج من السيرفر:

| الـ permission الناقصة | الحقول اللي بتبقى `null` |
|---|---|
| `ViewContactInfo` | `primaryMobile`, `secondaryMobile`, `email`, `whatsappNumber` |
| `ViewIdentityInfo` | `identityNumber`, `identityType` |
| `ViewFinancialSummary` | `financialSummary`, `totalPaidSar`, `outstandingSar` |
| `ViewComplaintsAndRatings` | `complaints`, `lastCustomerRating`, `syncedIsnadRatings` |

البحث: كلمة البحث اللي شكلها رقم موبايل بتتجاهل لو مفيش `ViewContactInfo`؛ واللي شكلها رقم هوية بتتجاهل لو مفيش `ViewIdentityInfo`. الـ response عمره ما يقول فيه نتيجة مطابقة ولا لأ.

**الـ Contract: صلاحيات الـ CRM للمستخدم الحالي** (الفرونت بيستخدمه عشان يبني المنيو وتابات الـ scope).

`GET api/crm/access/me` · الـ permission: أي مفتاح `Crm.*`

```json
{
  "isCrmEnabled": true,
  "branchIds": ["3f1c..."],
  "currentBranchId": "3f1c...",
  "leadScopes": ["My", "Team", "Unassigned"],
  "opportunityScopes": ["My", "Team"],
  "canExport": false,
  "salesTeamIds": ["91aa..."]
}
```

لو `Tenant.IsCrmEnabled = false` كل endpoint في `api/crm/*` ما عدا customer sources بيرجع `403` مع `Crm.Errors.CrmNotEnabled` (D-01).

**الـ Bulk actions.** كل bulk endpoint (في السبرنتات الجاية) بيرجع نتيجة لكل item لوحده، وعمره ما يفشّل الـ batch كله عشان item واحد برة الـ scope:

```json
{ "succeeded": ["id1", "id2"], "failed": [{ "id": "id3", "code": "Crm.Errors.OutOfScope" }] }
```

**شروط القبول**
- كل المفاتيح موجودة في `CrmPermissionDefinitionProvider` و`BusinessRolePermissions.json`.
- الـ unit tests في `EndpointAuthorizationRules` بتثبت إن كل CRM endpoint عليه permission ليها اسم.
- `CrmMaskingTests`: لكل حقل متخفي، المستخدم اللي معندوش الـ permission بياخد `null`، وده كمان جوه الـ nested DTOs والـ exports.
- المستخدم اللي معندوش أي مفتاح CRM بياخد `403` على كل CRM endpoint.

---

## CRM-ADM02-SEED-BE: عمل seed للـ 7 roles الافتراضية بتاعة الـ CRM

**المطلوب.** لما `Tenant.IsCrmEnabled` تبقى `true` (وفي أول تشغيل للـ tenants اللي متفعلة أصلاً)، نعمل الـ 7 roles لو مش موجودين. عمرنا ما نعيّنهم لمستخدمين. التشغيل تاني idempotent وعمره ما يكتب فوق تعديلات الأدمن.

| كود الـ Role | الاسم (ar) | المفاتيح الافتراضية (ملخص) |
|---|---|---|
| `CRM_MKT_OFFICER` | موظف التسويق | Campaigns.View/Create/Edit/LogSpend, Reports.ViewFunnel |
| `CRM_MKT_MANAGER` | مدير التسويق | صلاحيات الموظف + Campaigns.Approve |
| `CRM_SALES_EMP` | موظف المبيعات | Leads.ViewMy/CreateManual/LogContact/Qualify/ManageNurturing/Close, Opportunities.ViewMy/CreateDirect/PresentOptions/RecordSelection/CreateRequest/CloseLost, Tasks.View/Create/EditManual/RescheduleManual/CancelManual/Complete, Today.View, Customers.ViewList/ViewFile/ViewContactInfo, Timeline.View/AddNote |
| `CRM_SALES_SUP` | مشرف المبيعات | صلاحيات الموظف + ViewTeam/ViewUnassigned, Leads.Reassign/BulkActions/CorrectFollowUpDate/ResolveDuplicates, Opportunities.ViewTeam/BulkActions, Tasks.CorrectAutoDate, ControlTower.View, ActivityLog.View, Reports.ViewTeamPerformance |
| `CRM_CS_EMP` | موظف خدمة العملاء | Leads.CreateManual, AfterSale.ExecuteCheckins, Tasks.*, Customers.ViewList/ViewFile/ViewContactInfo |
| `CRM_CS_SUP` | مشرف خدمة العملاء | صلاحيات موظف خدمة العملاء + AfterSale.ManageAtRisk, Customers.ViewComplaintsAndRatings, ActivityLog.View |
| `CRM_MANAGEMENT` | الإدارة | كل مفاتيح `View*`، ViewAll, Scope.MultiBranch, ControlTower.View, ActivityLog.View, Reports.* (من غير إعدادات ومن غير تعديل) |

`Crm.Export` مقفولة في كل الـ roles، حتى الإدارة.

**الـ Contract.** مفيش endpoint جديد. بيشتغل جوه الـ command الموجود "تفعيل الـ CRM للـ tenant" وكمان كـ data seed contributor.

**شروط القبول**
- تفعيل الـ CRM بيعمل 7 roles بالظبط؛ التفعيل تاني مبيعملش أي role وبيحافظ على التعديلات.
- مفيش مستخدم بياخد role أوتوماتيك.
- الـ roles بتاعة المالية بتفضل شغالة بصفر مفاتيح CRM.

---

## CRM-ADM02-FE: الـ Permissions في الـ back-office

**المطلوب.** نعكس المفاتيح الجديدة في permissions بتاعة `@alasi/core` وفي `MenuPermissions`، نحط guard على كل route في الـ CRM، نخفي منيو الـ CRM كله لو المستخدم معندوش أي مفتاح CRM، ونخلي تابات الـ scope وزراير الـ export ماشية على `GET api/crm/access/me`.

**الملفات.** `alasi/projects/core` (ثوابت الـ permissions)، `alasi/projects/theme-shared/.../application-layout/menu.ts`، `PS/crm/src/lib/routes`، `PS/crm/src/lib/services/crm-access.service.ts` (نوسّعه، منكررهوش).

**القواعد**
- كل route في الـ CRM بيستخدم نفس المفتاح اللي على الـ menu entry بتاعته.
- تابات الـ scope (`My / Team / Unassigned / All`) بتظهر بس للـ scopes اللي راجعة من `access/me`.
- كل زرار "Export Excel" بيبقى مخفي إلا لو `canExport` بـ true (والسيرفر كمان بيرفض).
- الحقل اللي `null` بيتعرض كـ placeholder متخفي (`••••`)، عمره ما يتعرض كأنه "فاضي".

**شروط القبول**
- المستخدم اللي عنده `Crm.Leads.ViewMy` بس بيشوف صفحة الـ Leads بتاب "My" بس.
- المستخدم اللي معندوش أي مفتاح CRM مبيشوفش قسم الـ CRM في أي واحد من الـ 5 navigation layouts ولا في `Ctrl+K`.
- `crm-menu.spec.ts` و`navigation-sections.spec.ts` بيعدّوا بالـ entries الجديدة.

---

## CRM-LNK02-BE: تخزين الـ UTM والـ click id والـ promo attribution

**المطلوب.** جدول جديد وobject اختياري اسمه `attribution` على الـ intake commands. القيم الناقصة أو الغلط عمرها ما توقف الـ request.

**جدول `crm.CrmAttributionTouches`**

| Column | النوع | ملاحظات |
|---|---|---|
| `Id` | guid | |
| `TenantId` | guid | السيرفر هو اللي بيحطه |
| `EntityType` | int | `InboundEvent=1, Lead=2, Opportunity=3, Request=4` |
| `EntityId` | guid | |
| `TouchType` | int | `FirstTouch=1, LastTouch=2, PromoCode=3` |
| `UtmSource`, `UtmMedium`, `UtmCampaign`, `UtmContent`, `UtmTerm` | nvarchar(128) null | بيتعملهم trim والـ scripts بتتشال |
| `ClickIdType` | nvarchar(16) null | `gclid`, `fbclid`, `ctwa_clid`, `ttclid`, `sccid` |
| `ClickIdValue` | nvarchar(256) null | |
| `DiscountCode`, `ReferralCode` | nvarchar(64) null | |
| `LandingPageUrl`, `ReferrerUrl` | nvarchar(500) null | الـ query string بيفضل، والـ fragment بيتشال |
| `CapturedAtUtc` | datetime2 | بيتحط مرة واحدة، وعمره ما يتحدث |

**الـ DTO المشترك `AttributionInput`** (بيتضاف كـ property اختيارية على `ContactUs`، و`Register`، والـ create-request commands بتاعة Recruitment وLaborLeasing وSponsorshipTransfer):

```json
{
  "firstTouch": {
    "utmSource": "meta", "utmMedium": "paid_social", "utmCampaign": "ramadan",
    "utmContent": "video_a", "utmTerm": null,
    "clickIdType": "fbclid", "clickIdValue": "IwAR3x...",
    "landingPageUrl": "https://rawafdnajd.isnad.sa/services/recruitment?utm_source=meta",
    "referrerUrl": "https://l.facebook.com/", "capturedAtUtc": "2026-12-20T18:04:11Z"
  },
  "lastTouch": { "utmSource": "google", "utmCampaign": "brand", "clickIdType": "gclid", "clickIdValue": "Cj0K...", "capturedAtUtc": "2026-12-26T09:12:00Z" },
  "discountCode": "RAMADAN25",
  "referralCode": null
}
```

**القواعد**
- أي string أطول من الـ column بتاعه بيتقص، مش بيترفض. الـ `clickIdType` الغلط بيتشال. الـ payload الغلط بيتعمله log بالـ id بس (من غير القيم، H11).
- بيتحفظ في نفس الـ transaction بتاعة الـ request/lead، أو عن طريق الـ outbox لو الـ command في module تاني.
- لو الـ customer source على الـ request فاضي و`utmSource` بيطابق `CrmCustomerSource.Code` شغال (LNK-01)، الـ source بيتملى منه.

**شروط القبول**
- `utm_source=meta&utm_campaign=ramadan&fbclid=xyz`، وبعدين 3 page views، وبعدين request: كل القيم بتتحفظ بـ `EntityType=Request`.
- الـ request اللي من غير `attribution` بينجح بالظبط زي الأول.
- `utm_campaign` طوله 2 000 حرف بيتخزن 128 حرف والـ request بينجح.

---

## CRM-LNK02-WEB: التقاط الـ attribution في customer_web

**المطلوب.** `CaptureAttributionInterceptor` (أو `APP_INITIALIZER` ومعاه HTTP interceptor) في `customer_web/projects/core`:

1. مع تحميل أي صفحة، نقرا `utm_source`، `utm_medium`، `utm_campaign`، `utm_content`، `utm_term`، `gclid`، `fbclid`، `ttclid`، `ScCid`، `referral_code` من الـ URL.
2. نخزنهم تحت key خاص بكل tenant في `localStorage` لمدة 30 يوم (قابلة للتغيير في الـ environment). نحتفظ بـ `firstTouch`؛ ونبدّل `lastTouch` لما الـ URL يبقى فيه قيم جديدة.
3. نضيف `attribution` على الـ body بتاع `ContactUs`، و`Register`، وكل create-request call. عمرنا ما نضيفه على أي calls تانية.
4. أخطاء الـ storage (الـ private mode) بنبلعها؛ والـ request بيتبعت من غير `attribution`.
5. نمسح القيم المتخزنة لما الـ tenant يتغير.

**شروط القبول:** زي CRM-LNK02-BE، بس من ناحية البراوزر (تاب الـ network بيبيّن `attribution` على الـ 3 calls دول بس).

---

## CRM-LNK02-MOB: التقاط الـ attribution في الموبايل أبلكيشن

**المطلوب.** نقرا نفس الـ params من Universal Links / App Links / deferred deep links، نحتفظ بيهم في `SecureStorage` لمدة 30 يوم بنفس قاعدة الـ first/last، ونبعت نفس object الـ `attribution` على `Register` والـ create-request. (ريبو الموبايل، مش الريبو ده.)

---

## CRM-S1-QA: جولة اختبار الـ permissions والـ attribution

- Matrix test: كل role من الـ 7 قصاد كل menu entry في الـ CRM وكل مجموعة endpoints.
- الـ Masking: الموبايل والهوية متخفيين في الليستة، والتفاصيل، والبحث، والـ export.
- الـ Attribution: الويب، والموبايل، والـ promo code، والـ UTM الناقص، والقيم الطويلة جداً.
