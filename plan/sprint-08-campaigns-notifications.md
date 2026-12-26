# Sprint 8: Campaigns and notifications

**Goal.** Marketing runs campaigns with approval, budget guardrails, manual spend and a real ROAS from confirmed finance payments; lost deals come back through win-back; the 22 CRM notifications run on the existing `Alasi.Messaging`.

**Source files:** `Cycle-06/01-Epic-06-07-...md`, `Cycle-06/UI-Brief-AfterSale-and-Reports.md`.
**UI reference:** `ui-v2/growth.html` (Campaigns tab).
**Business docs:** no alasi-docs page covers campaigns or the notification catalog yet; every rule below is "design file only" (documentation gap to raise with the docs owner).

| Task | Type | Priority | Points | Depends on |
|---|---|---|---|---|
| CRM-CMP-BE | BE | High | 8 | CRM-ADM02-BE, CRM-LNK02-BE |
| CRM-CMP-SPEND-BE | BE | High | 5 | CRM-CMP-BE, CRM-LNK06-07-BE |
| CRM-CMP-FE | FE | High | 8 | CRM-CMP-BE, CRM-CMP-SPEND-BE |
| CRM-WINBACK-BE | BE | Medium | 5 | CRM-SW13-BE, CRM-SW14-BE |
| CRM-WINBACK-FE | FE | Low | 2 | CRM-WINBACK-BE |
| CRM-NTF-BE | BE | High | 8 | CRM-WF02-BE, CRM-SW14-BE |
| CRM-NTF-FE | FE | Medium | 3 | CRM-NTF-BE |
| CRM-S8-QA | QA | Medium | 3 | all above |

---

## CRM-CMP-BE: Campaigns, keys, lifecycle and approval

**Tables**

| Table | Main columns |
|---|---|
| `crm.CrmCampaigns` | `Id`, `Name nvarchar(150)`, `OwnerUserId`, `ServicesJson` (or All), `BranchIdsJson` (or All), `ChannelsJson`, `StartDate`, `EndDate`, `BudgetSar` (≥ 0), `TargetLeads` (> 0), `Status`, `RejectReason null`, `CancelReason null`, `ApprovedByUserId null`, `ApprovedAtUtc null`, `EvaluationEndsOn`, `IsPriority`, `RowVersion` |
| `crm.CrmCampaignKeys` | `Id`, `CampaignId`, `KeyType` (`Utm, DiscountCode, AdId`), `Value nvarchar(128)` |

`Status`: `Draft → PendingApproval → (Rejected → Draft) | Scheduled → Active ⇄ Paused → Completed → Evaluated`; `Cancelled` from any non-final state with a reason. `Active` and `Completed` are set by a daily job on `StartDate` / `EndDate`; `Evaluated` after the 60-day evaluation window.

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

Create body:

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

Reject body `{ "reason": "الميزانية أعلى من خطة الربع" }`; cancel body `{ "reason": "…" }`.

**Rules**
- `endDate >= startDate`; `budgetSar >= 0` (organic campaigns allowed); `targetLeads > 0`.
- One key value cannot belong to two campaigns that overlap in an active state → `409 Crm.Errors.CampaignKeyInUse` with `data.campaignId`.
- Changing `budgetSar` on an approved campaign sends it back to `PendingApproval` (`data.requiresReapproval: true`).
- An approver cannot approve their own campaign (`Crm.Errors.SelfApprovalNotAllowed`).

---

## CRM-CMP-SPEND-BE: Manual spend and live metrics

**Table `crm.CrmCampaignSpends`**: `Id`, `CampaignId`, `SpendDate`, `AmountSar` (> 0), `Channel`, `Notes`, `CreatedByUserId`, `RowVersion`.

`POST api/crm/campaigns/{id}/spends` · `Crm.Campaigns.LogSpend` — `{ "spendDate": "2027-02-25", "amountSar": 3200.00, "channel": "Meta", "notes": null }`
`GET api/crm/campaigns/{id}/spends`, `DELETE api/crm/campaigns/{id}/spends/{spendId}` (same permission, only within 7 days).

Spend that would pass the budget → `422 Crm.Errors.SpendExceedsBudget`; the caller must raise the budget (re-approval) first. At 80% the marketing manager is notified once per campaign (notification #18).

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

Formulas: CPL = spend ÷ leads; conversion = paid requests ÷ leads; CPA = spend ÷ paid requests; net revenue = confirmed paid invoices − confirmed refunds and guarantee returns; ROAS = net revenue ÷ spend. Divide by zero → `null`, never 0. Leads within 7 days after `EndDate` count. Only confirmed finance values (LNK-05/07).

---

## CRM-CMP-FE: Campaigns tab

- `growth.html` Campaigns tab in `PS/crm` (route `/crm/growth`, `Crm.Campaigns.View`).
- KPI strip (active campaigns, spend, leads, ROAS), approvals card for `Crm.Campaigns.Approve` (approve / reject with reason), campaign table (status pill, keys, budget bar with 80% mark, leads, paid, net revenue, ROAS).
- Create/edit drawer with keys editor; shows `CampaignKeyInUse` on the key row; budget change on an approved campaign warns that it needs re-approval.
- Manual spend modal; `SpendExceedsBudget` message.

---

## CRM-WINBACK-BE: Nightly win-back and visa-pending nurture

- **Win-back job (nightly):** for each Lost snapshot with mapping `Price` or `WaitingTime` (last 180 days), compare with the current catalog price / expected arrival days for the same service and nationality. Improvement above the threshold (settings: `priceDropPercent` default 10, `waitingDropDays` default 14) → follow-up task for the owner (type `Call`, title "فرصة استرجاع"), or a template message when the customer has marketing opt-in and is not suppressed. Once per snapshot per improvement.
- **Visa-pending nurture:** reminder message after entering Nurturing with `VisaPending`, and a task on `ExpectedVisaDate`.
- `GET api/crm/winback/candidates?from=&to=` · `Crm.Campaigns.View` → `{ items: [{ opportunityId, customerName, lostReason, offeredPriceSar, currentPriceSar, offeredWaitingDays, currentWaitingDays, taskId }] }`.
- `GET / PUT api/crm/winback/settings` · `Crm.Campaigns.Edit`.

## CRM-WINBACK-FE

Win-back card on the Campaigns tab (count from last night, link to the list with the created tasks).

---

## CRM-NTF-BE: 22 notifications in Alasi.Messaging

Register templates (AR/EN, editable) and triggers in the existing messaging catalog. No new notification engine.

**Staff (in-app always, email optional):**

| # | Code | Trigger | Recipient |
|---|---|---|---|
| 1 | `CRM_LEAD_ASSIGNED` | lead assigned | new owner |
| 2 | `CRM_LEAD_UNTOUCHED` | standard lead no contact 30 / 60 min | owner / supervisor |
| 3 | `CRM_LEAD_UNTOUCHED_HIGH` | high-priority lead 15 / 30 min | owner / supervisor |
| 4 | `CRM_UNASSIGNED_QUEUE` | lead in unassigned queue | supervisor, **sent immediately even after hours** |
| 5 | `CRM_LEAD_REASSIGNED` | reassign | old + new owner |
| 6 | `CRM_DUPLICATE_REVIEW` | review task created | supervisor |
| 7 | `CRM_TASK_DUE` | task due / overdue (+1 working day) | assignee |
| 8 | `CRM_NURTURING_DUE` | nurturing return date | owner |
| 9 | `CRM_OPP_STALLED` | opportunity idle 3 / 7 working days | owner / supervisor |
| 10 | `CRM_OPP_WON` | Won by finance | owner + supervisor |
| 11 | `CRM_CV_HOLD_EXPIRED` | 24 h hold expired | owner |
| 12 | `CRM_REQUEST_STUCK` | SLA-02 escalation | department manager + CS |
| 13 | `CRM_DELIVERY_DELAYED` | logistics delay / cancel | CS |
| 14 | `CRM_CHECKIN_DUE` | guarantee check-in 7/30/60/85 | CS employee |
| 15 | `CRM_LOW_RATING` | rating 1–2 | CS supervisor |
| 16 | `CRM_AT_RISK` | customer flagged At Risk | CS supervisor |
| 17 | `CRM_LEASE_RENEWAL_OPENED` | lease renewal opened | owner |
| 18 | `CRM_CAMPAIGN_BUDGET_80` | spend ≥ 80% | marketing manager |
| 19 | `CRM_CAMPAIGN_PENDING_APPROVAL` | campaign submitted | marketing manager |

**Customer (SMS/email in phase 1, WhatsApp template after the link):** `CRM_SURVEY` (max 1 per 14 days), `CRM_PUBLIC_REVIEW_LINK` (after guarantee passed, no rating gate, D-03), `CRM_DELAY_NOTICE` (sent by CS from the delay task).

**Rules:** after-hours hold until the next shift start (except #4); deduplication key `(code, entityId, level)`; fallback recipient branch supervisor → management when the target role is empty in the branch; deep link to the record in every staff notification; suppression for blacklisted/suspended/opted-out customers (mandatory operational messages from Esnad are not affected).

**Payload contract (in-app):**

```json
{ "code": "CRM_LEAD_ASSIGNED", "titleAr": "تم إسناد عميل محتمل جديد", "bodyAr": "نورة الحربي — استقدام", "deepLink": "/crm/leads?open=l1...", "entityType": "Lead", "entityId": "l1...", "createdAtUtc": "…" }
```

## CRM-NTF-FE

Deep links open the board with the drawer (`?open=`); the CRM templates appear in the existing messaging templates screen (category "CRM"); notification bell icons per code group.

---

## CRM-S8-QA

Campaign lifecycle including re-approval and self-approval block; key uniqueness; ROAS with a late refund after the campaign closed; win-back runs twice → one task; after-hours hold with #4 exception; dedup.
