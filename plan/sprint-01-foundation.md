# Sprint 1: Foundation and permissions

**Goal.** Every CRM screen and endpoint after this sprint is protected by a named permission, sensitive fields are masked on the server, and every website and app visit keeps its UTM and promo data until a lead or request is created.

**Source files:** `Cycle-01/01-ADM-02-Permissions-and-Default-Roles.md`, `Cycle-01/02-LNK-02-Web-App-UTM-Attribution.md`.
**Business docs:** alasi-docs `services/crm/02-settings-and-permissions.md` §1.7 (review). It documents the settings permissions only; the workspace permissions below are "design file only" until the page is updated.

| Task | Plane | Type | Priority | Points | Depends on |
|---|---|---|---|---|---|
| CRM-ADM02-BE | #741 | BE | Urgent | 8 | – |
| CRM-ADM02-SEED-BE | #741 | BE | Urgent | 5 | CRM-ADM02-BE |
| CRM-ADM02-FE | #741 | FE | Urgent | 5 | CRM-ADM02-BE |
| CRM-LNK02-BE | #810 | BE | High | 5 | LNK-01 (done) |
| CRM-LNK02-WEB | #810 | FE (customer_web) | High | 3 | CRM-LNK02-BE |
| CRM-LNK02-MOB | #810 | Mobile | High | 3 | CRM-LNK02-BE |
| CRM-S1-QA | #741, #810 | QA | High | 5 | all above |

---

## CRM-ADM02-BE: CRM permission tree, scope and field masking

**What.** Declare the full `Permissions.Crm.*` tree in `CrmPermissionDefinitionProvider` and enforce it in every CRM query and command: scope (My / Team / Unassigned / All / MultiBranch), field masking, and the export switch.

**Permission tree** (all tenant side, none for host):

| Group | Keys |
|---|---|
| Customers & masking | `Crm.Customers.ViewList`, `.ViewFile`, `.ViewContactInfo`, `.ViewIdentityInfo`, `.ViewFinancialSummary`, `.ViewComplaintsAndRatings`, `Crm.Timeline.View`, `.AddNote`, `Crm.HouseholdLinks.View`, `.Add`, `.Remove` |
| Leads | `Crm.Leads.ViewMy`, `.ViewTeam`, `.ViewUnassigned`, `.ViewAll`, `.CreateManual`, `.LogContact`, `.Reassign`, `.Qualify`, `.ManageNurturing`, `.CorrectFollowUpDate`, `.Close`, `.BulkActions`, `.ResolveDuplicates` |
| Opportunities | `Crm.Opportunities.ViewMy`, `.ViewTeam`, `.ViewAll`, `.CreateDirect`, `.PresentOptions`, `.RecordSelection`, `.CreateRequest`, `.CloseLost`, `.BulkActions` |
| Tasks & control | `Crm.Tasks.View`, `.Create`, `.EditManual`, `.RescheduleManual`, `.CancelManual`, `.Complete`, `.CorrectAutoDate`, `Crm.Today.View`, `Crm.ActivityLog.View`, `Crm.ControlTower.View` |
| Workflow & admin | existing settings keys + `Crm.DistributionRules.View/Create/Edit/Delete`, `Crm.SalesTeams.View/Manage`, `Crm.WorkflowDesigner.Manage`, `Crm.SetAside.Manage`, `Crm.PrioritySettings.Manage` |
| Campaigns, after-sale, reports | `Crm.Campaigns.View/Create/Edit/Approve/LogSpend`, `Crm.AfterSale.ManageSettings/ExecuteCheckins/ManageAtRisk`, `Crm.Reports.ViewFunnel`, `Crm.Reports.ViewTeamPerformance`, `Crm.Export`, `Crm.Scope.MultiBranch` |

Existing keys `Crm.Leads.Create`, `.ViewList`, `.ViewDetails`, `.ReviewMatches`, `.Export` are renamed to `CreateManual`, `ViewMy`, (merged into the view keys), `ResolveDuplicates`, `Crm.Export`, with a data migration on granted permissions. (Waiting for approval, see README.)

**Scope rule (one shared filter, `ICrmScopeFilter`).**

| Caller has | Sees |
|---|---|
| `ViewMy` | records where `OwnerId = currentUser` |
| `ViewTeam` | records owned by members of the caller's sales teams |
| `ViewUnassigned` | records with `OwnerId = null` in the caller's branches |
| `ViewAll` | all records in the caller's branches |
| + `Scope.MultiBranch` | the branches above widen to every branch the user belongs to; without it only the user's current branch |

No view key at all = `403`. A record outside scope = `404`.

**Masking rule (one serializer step, `ICrmFieldMasker`).** It runs on every CRM DTO before it leaves the server:

| Missing permission | Fields set to `null` |
|---|---|
| `ViewContactInfo` | `primaryMobile`, `secondaryMobile`, `email`, `whatsappNumber` |
| `ViewIdentityInfo` | `identityNumber`, `identityType` |
| `ViewFinancialSummary` | `financialSummary`, `totalPaidSar`, `outstandingSar` |
| `ViewComplaintsAndRatings` | `complaints`, `lastCustomerRating`, `syncedIsnadRatings` |

Search: a search term that looks like a phone number is ignored without `ViewContactInfo`; one that looks like an id number is ignored without `ViewIdentityInfo`. The response never says whether a match exists.

**Contract: current user CRM access** (used by the frontend to build the menu and the scope tabs).

`GET api/crm/access/me` · permission: any `Crm.*` key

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

If `Tenant.IsCrmEnabled = false` every `api/crm/*` endpoint except customer sources returns `403` with `Crm.Errors.CrmNotEnabled` (D-01).

**Bulk actions.** Every bulk endpoint (later sprints) returns per-item results and never fails the whole batch because one item is out of scope:

```json
{ "succeeded": ["id1", "id2"], "failed": [{ "id": "id3", "code": "Crm.Errors.OutOfScope" }] }
```

**Acceptance criteria**
- All keys are in `CrmPermissionDefinitionProvider` and `BusinessRolePermissions.json`.
- Unit tests in `EndpointAuthorizationRules` show every CRM endpoint has a named permission.
- `CrmMaskingTests`: for each masked field, a caller without the permission gets `null`, also inside nested DTOs and exports.
- A user with no CRM key gets `403` on every CRM endpoint.

---

## CRM-ADM02-SEED-BE: Seed the 7 default CRM roles

**What.** When `Tenant.IsCrmEnabled` becomes `true` (and on first run for tenants already enabled), create the 7 roles if missing. Never assign them to users. Re-running is idempotent and never overwrites an admin's edits.

| Role code | Name (ar) | Default keys (summary) |
|---|---|---|
| `CRM_MKT_OFFICER` | موظف التسويق | Campaigns.View/Create/Edit/LogSpend, Reports.ViewFunnel |
| `CRM_MKT_MANAGER` | مدير التسويق | officer + Campaigns.Approve |
| `CRM_SALES_EMP` | موظف المبيعات | Leads.ViewMy/CreateManual/LogContact/Qualify/ManageNurturing/Close, Opportunities.ViewMy/CreateDirect/PresentOptions/RecordSelection/CreateRequest/CloseLost, Tasks.View/Create/EditManual/RescheduleManual/CancelManual/Complete, Today.View, Customers.ViewList/ViewFile/ViewContactInfo, Timeline.View/AddNote |
| `CRM_SALES_SUP` | مشرف المبيعات | employee + ViewTeam/ViewUnassigned, Leads.Reassign/BulkActions/CorrectFollowUpDate/ResolveDuplicates, Opportunities.ViewTeam/BulkActions, Tasks.CorrectAutoDate, ControlTower.View, ActivityLog.View, Reports.ViewTeamPerformance |
| `CRM_CS_EMP` | موظف خدمة العملاء | Leads.CreateManual, AfterSale.ExecuteCheckins, Tasks.*, Customers.ViewList/ViewFile/ViewContactInfo |
| `CRM_CS_SUP` | مشرف خدمة العملاء | CS employee + AfterSale.ManageAtRisk, Customers.ViewComplaintsAndRatings, ActivityLog.View |
| `CRM_MANAGEMENT` | الإدارة | all `View*` keys, ViewAll, Scope.MultiBranch, ControlTower.View, ActivityLog.View, Reports.* (no settings, no edits) |

`Crm.Export` is off in every role, including Management.

**Contract.** No new endpoint. It runs inside the existing "enable CRM for tenant" command and as a data seed contributor.

**Acceptance criteria**
- Enabling CRM creates exactly 7 roles; enabling again creates none and keeps edits.
- No user gets a role automatically.
- Finance roles keep working with zero CRM keys.

---

## CRM-ADM02-FE: Permissions in the back-office

**What.** Mirror the new keys in `@alasi/core` permissions and `MenuPermissions`, guard every CRM route, hide the whole CRM menu when the user has no CRM key, and drive the scope tabs and export buttons from `GET api/crm/access/me`.

**Files.** `alasi/projects/core` (permission constants), `alasi/projects/theme-shared/.../application-layout/menu.ts`, `PS/crm/src/lib/routes`, `PS/crm/src/lib/services/crm-access.service.ts` (extend, do not duplicate).

**Rules**
- Every CRM route uses the same key as its menu entry.
- Scope tabs (`My / Team / Unassigned / All`) render only the scopes returned by `access/me`.
- Every "Export Excel" button is hidden unless `canExport` is true (the server also refuses).
- A `null` field renders as a masked placeholder (`••••`), never as "empty".

**Acceptance criteria**
- A user with only `Crm.Leads.ViewMy` sees the Leads page with the "My" tab only.
- A user with no CRM key does not see the CRM section in any of the 5 navigation layouts or in `Ctrl+K`.
- `crm-menu.spec.ts` and `navigation-sections.spec.ts` pass with the new entries.

---

## CRM-LNK02-BE: Store UTM, click id and promo attribution

**What.** New table and an optional `attribution` object on the intake commands. Missing or bad values never block the request.

**Table `crm.CrmAttributionTouches`**

| Column | Type | Notes |
|---|---|---|
| `Id` | guid | |
| `TenantId` | guid | stamped by the server |
| `EntityType` | int | `InboundEvent=1, Lead=2, Opportunity=3, Request=4` |
| `EntityId` | guid | |
| `TouchType` | int | `FirstTouch=1, LastTouch=2, PromoCode=3` |
| `UtmSource`, `UtmMedium`, `UtmCampaign`, `UtmContent`, `UtmTerm` | nvarchar(128) null | trimmed, scripts stripped |
| `ClickIdType` | nvarchar(16) null | `gclid`, `fbclid`, `ctwa_clid`, `ttclid`, `sccid` |
| `ClickIdValue` | nvarchar(256) null | |
| `DiscountCode`, `ReferralCode` | nvarchar(64) null | |
| `LandingPageUrl`, `ReferrerUrl` | nvarchar(500) null | query string kept, fragment removed |
| `CapturedAtUtc` | datetime2 | set once, never updated |

**Shared DTO `AttributionInput`** (added as an optional property to `ContactUs`, `Register`, and the create-request commands of Recruitment, LaborLeasing and SponsorshipTransfer):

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

**Rules**
- Each string longer than its column is cut, not rejected. Invalid `clickIdType` is dropped. A bad payload is logged by id only (no values, H11).
- Saved in the same transaction as the request/lead, or through the outbox if the command is in another module.
- If the customer source on the request is empty and `utmSource` matches an active `CrmCustomerSource.Code` (LNK-01), the source is filled from it.

**Acceptance criteria**
- `utm_source=meta&utm_campaign=ramadan&fbclid=xyz`, three page views, then a request: all values saved with `EntityType=Request`.
- A request with no `attribution` succeeds exactly as before.
- A 2 000-character `utm_campaign` is stored as 128 characters and the request succeeds.

---

## CRM-LNK02-WEB: Capture attribution in customer_web

**What.** `CaptureAttributionInterceptor` (or an `APP_INITIALIZER` plus an HTTP interceptor) in `customer_web/projects/core`:

1. On any page load, read `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `fbclid`, `ttclid`, `ScCid`, `referral_code` from the URL.
2. Store under a per-tenant key in `localStorage` for 30 days (configurable in the environment). Keep `firstTouch`; replace `lastTouch` when the URL has new values.
3. Add `attribution` to the body of `ContactUs`, `Register` and every create-request call. Never add it to other calls.
4. Storage errors (private mode) are swallowed; the request is sent without `attribution`.
5. Clear the stored values on tenant switch.

**Acceptance criteria:** as in CRM-LNK02-BE, seen from the browser (network tab shows `attribution` on the three calls only).

---

## CRM-LNK02-MOB: Capture attribution in the mobile app

**What.** Read the same params from Universal Links / App Links / deferred deep links, keep them in `SecureStorage` for 30 days with the same first/last rule, and send the same `attribution` object on `Register` and create-request. (Mobile repo, not this repo.)

---

## CRM-S1-QA: Permissions and attribution test pass

- Matrix test: each of the 7 roles against each CRM menu entry and endpoint group.
- Masking: phone and id hidden in list, details, search, export.
- Attribution: web, mobile, promo code, missing UTM, very long values.
