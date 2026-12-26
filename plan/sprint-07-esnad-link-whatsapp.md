# Sprint 7: Esnad link and WhatsApp

**Goal.** The CRM is linked to Esnad requests and finance without ever blocking them: one-click request creation, automatic linking of self-service requests, Won and its reversal from confirmed finance only, attribution, post-delivery events on the timeline, and WhatsApp messages feeding the engine.

**Source files:** `Cycle-05/01-LNK-03-to-10-...md`, `Cycle-05/02-WA-Bridge-...md`.
**Business docs:** alasi-docs `services/crm/03-leads-opportunities-and-linking.md` (bridge with Esnad requests and `Sales`) and `04-channels-and-whatsapp.md` (WhatsApp core state) — both review. The doc lists `#997`, `#999`, `#1000` on unmerged branches; WA-02 waits for them on `develop`.
**Parallel start:** CRM-G08-BE and CRM-LNK10-BE only need S3 and can start in S5/S6 if a backend developer is free.

| Task | Plane | Type | Priority | Points | Depends on |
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
| CRM-WA02-BE | – | BE | High | 5 | CRM-ENG01-BE, WhatsApp `#1000` merged |
| CRM-WA03-BE | – | BE | Medium | 5 | CRM-WA02-BE |
| CRM-WA-FE | – | FE | Medium | 2 | CRM-WA02-BE |

---

## CRM-G08-BE: The two missing backend events and the ledger reader

1. Raise `SponsorshipTransferStatusReachedEvent { requestId, tenantId, statusCode, occurredAtUtc }` in the SponsorshipTransfer module (same shape as `RecruitmentStatusReachedEvent`).
2. Raise `ConfirmedWorkerReturnInWarrantyEvent { replacementRequestId, originalRequestId, customerId, occurredAtUtc }` in `ConfirmWorkerReturnCommandHandler`.
3. Add `ISalesLedgerReader` in `Sales.Application.Contracts`: `GetConfirmedServicePaymentsAsync(requestId)` → `[{ paymentId, amountSar, confirmedAtUtc, kind (Payment|Refund) }]`.

Producers only raise the event; no CRM code runs in their transaction except the LNK-10 outbox row.

---

## CRM-LNK10-BE: Integration events reliability layer (#844)

**Table `crm.CrmIntegrationEvents`**: `Id`, `SourceModule`, `EventType`, `SourceEventId`, unique `(SourceModule, EventType, SourceEventId)`, `PayloadJson`, `OccurredAtUtc` (original), `Status` (`Pending, Processed, PendingBusinessDependency, TechnicalFailure, Ignored`), `DependencyKey null`, `Attempts`, `NextAttemptAtUtc`, `LastError` (no PII).

- Producers (MediatR handlers in Recruitment, LaborLeasing, SponsorshipTransfer, Sales, Housing, Logistics, Complaints) insert one row in their own transaction. No exception, no HTTP call.
- Worker: processes by `OccurredAtUtc`; business-effect dedup (e.g. Won already set → skip); out-of-order protection (reads the current status before changing anything).
- `PendingBusinessDependency` resumes when its dependency is cleared (e.g. a duplicate review decided).
- `TechnicalFailure`: exponential retry, then dead-letter alert to admins.
- `Ignored`: tenant without CRM, or event older than the tenant's CRM start date.

`GET api/crm/integration-events?status=&eventType=&from=&to=` · `Crm.SetAside.Manage` (admin troubleshooting) and `POST api/crm/integration-events/{id}/retry`.

---

## CRM-LNK03-BE: Create an Esnad request from an opportunity (#811)

`GET api/crm/opportunities/{id}/request-handoff` · `Crm.Opportunities.CreateRequest`

```json
{ "requestType": "Recruitment", "customerId": "c1...", "customerIsDraft": true, "missingCustomerFields": ["identityNumber", "city"],
  "prefill": { "nationalityId": "ph", "professionId": "housemaid", "selectedCvId": "cv2", "visaOwnerCustomerId": "c4...", "customerSourceCode": "META", "salesEmployeeId": "u1..." },
  "returnUrl": "/crm/opportunities?open=o7..." }
```

`requestType`: `Recruitment | LaborLeasing | SponsorshipTransfer | LeaseRenewal`. Each request module's create command accepts an optional `crmOpportunityId`; on success it writes the outbox event `RequestCreatedFromCrm`, and LNK-10 links `RequestId ↔ OpportunityId` (`crm.CrmRequestLinks`: `OpportunityId`, `RequestType`, `RequestId`, `LinkedBy` (`Handoff, AutoMatch, Review, AutoCreated`), `LinkedAtUtc`, `UnlinkedAtUtc null`) and moves the opportunity to RequestCreated.

Errors: `Crm.Errors.RequestAlreadyLinked` (409), `Crm.Errors.CustomerIncomplete` (422 with `missingCustomerFields`).

## CRM-LNK03-FE: Create request hand-off

"إنشاء طلب إسناد" in the drawer (`allowedActions` contains `CreateRequest`): if the customer is a draft, open the customer completion form first; then navigate to the existing request form with the prefill (query/state), passing `crmOpportunityId`; after save, return to `returnUrl` and the card shows the REQ chip.

---

## CRM-LNK04-BE: Auto-link self-service requests (#812)

On `RequestCreated` from web, app or dashboard without `crmOpportunityId`:
- Candidates: open opportunities of the contracting customer (or a household link registered as contracting party), same service, no active linked request.
- 1 candidate → link, move to RequestCreated.
- 2+ → narrow by selected CV/option; still 2+ → create a `CrmAssociationReviewTask`.
- 0 → auto-create a direct opportunity (`origin = OperationalIntegration`), linked, no ADM-06 required.

**Table `crm.CrmAssociationReviewTasks`**: `Id`, `RequestType`, `RequestId`, `CandidateOpportunityIdsJson`, `Status` (`Open, Linked, DirectCreated`), `DecidedByUserId`, `DecidedAtUtc`, `RowVersion`.

| Method | Route | Permission |
|---|---|---|
| GET | `api/crm/association-reviews?status=Open` | `Crm.Leads.ResolveDuplicates` |
| GET | `api/crm/association-reviews/{id}` | same |
| POST | `api/crm/association-reviews/{id}/decision` | same |

Details: request summary (number, service, selected option, created via) + candidate opportunities (number, owner, stage, selected option, last activity). Decision body: `{ "decision": "LinkTo", "opportunityId": "o7...", "rowVersion": "…" }` or `{ "decision": "CreateDirect" }`.

## CRM-LNK04-FE: Association review screen (G-05)

Supervisor list (new saved view "مراجعة الربط" on the opportunities board + Control Tower badge) and a comparison modal: request on one side, candidate cards on the other, "اربط بهذه الفرصة" per candidate or "أنشئ فرصة مباشرة".

---

## CRM-LNK05-BE: Finance payment sync (#813)

`FinancePaymentSync` handles payment, refund, warranty-return and void events through LNK-10 and calls the gateway with `ActorKind.Finance`.

| Event | Effect |
|---|---|
| First qualifying confirmed service payment | opportunity → Won (once), `WonAtUtc` set, `ConfirmedServicePaymentsSar` updated |
| Later instalments | amounts updated; Won not repeated; repeat counter unchanged |
| Confirmed refund above the service's reversal threshold | Won → Lost once (system reason `Refund`), original `WonAtUtc` kept |
| Confirmed return in warranty | Won → Lost now (system reason `WarrantyReturn`); a later refund only updates amounts |
| Pre-payment void | unlink the request, opportunity back to its previous open stage; never undoes a confirmed sale |

Drafts and sales movements alone never set Won. Opportunity fields added: `WonAtUtc`, `ConfirmedServicePaymentsSar`, `ConfirmedRefundsSar`, `ReversedAtUtc null`.

**SignalR:** `CrmOpportunityWon { opportunityId }`, `CrmOpportunityReversed { opportunityId, reason }`.

---

## CRM-LNK06-07-BE: Sales employee and campaign attribution (#814, #834)

- **LNK-06:** when a linked request has no sales employee, set it to the opportunity owner through `ISalesAttributionSource.ReassignAsync`, only if the owner has an active sales employee profile and the financial period is open. An existing sales employee is never changed.
- **LNK-07:** campaign for a paid request, first match wins: (1) campaign of the first lead of the opportunity, (2) discount code on the request, (3) last valid UTM within 7 days after the campaign end, (4) `Unattributed`. Stored as `CampaignId`, `AttributionRule` (`FirstLead, PromoCode, LateUtc, Unattributed`) on the request link. Late payments and refunds update the campaign's net revenue even after it closes.

---

## CRM-LNK08-09-BE: Lifecycle and post-delivery events (#839, #843)

Each event writes a `CrmTimelineEntries` row (short title, no internal detail) and, where noted, starts a CRM effect.

| Event | CRM effect |
|---|---|
| Customer registered (draft → full) | customer `IsDraft = false` |
| Request stage reached (all 3 services) | timeline |
| Recruitment 24 h CV hold expired | same as SW-12 expiry job |
| Private request withdrawn | private opportunity → Lost (system reason) |
| Worker arrived | timeline |
| Worker handed over (`WorkerHandoverConfirmedEvent`) | customer status `InGuarantee`, start AFS-02 plan (S9) |
| Transfer trial started / completed | timeline; AFS-02 starts at trial start |
| Guarantee passed (daily check on `WarrantyEndDate`) | customer status `Current`, public review link (S9) |
| Warranty return | LNK-05 reversal |
| Lease contract ending / extended | open lease renewal 14 days before end (S9) |
| Complaint opened / closed | At Risk evaluation (S9) |
| Worker rating | timeline (ISNAD rating, separate from CRM rating) |
| Housing entry / exit | short timeline title only |
| Logistics delay / cancel | short title + CS task |

---

## CRM-WA02-BE: WhatsApp bridge and coexistence echo

- Inbound customer message (`#1000`) → inbound event `Provider = WhatsApp` with E.164 phone, BSUID, `referral.ctwa_clid` (attribution click id `ctwa_clid`).
- `smb_message_echoes` (rep replied from the business phone) and inbox replies → outbound timeline entry; first outbound on a New lead calls the gateway (`ActorKind.CrmEngine`) New → Contacting and stops the first-response timer; stops the WA-03 bot for that conversation.
- Meta 24-hour window: free text only within 24 h of the customer's last message; after that only approved templates (`#999`).
- Suppression: no marketing to blacklisted/suspended or opted-out customers; "توقف" / "STOP" removes marketing opt-in immediately.

## CRM-WA03-BE: Instant qualification menu

State machine per new conversation (only when no rep replied yet): Service → Nationality → VisaStatus, configurable per tenant (`GET / PUT api/crm/whatsapp/qualification-menu`, `Crm.QualificationFields.Edit`). Answers are saved as ADM-06 answers on the lead (`filledBy = WhatsAppMenu`) and the score is recalculated. Human handover stops it immediately.

## CRM-WA-FE: WhatsApp actions on cards and drawer

WhatsApp quick action opens the existing inbox conversation for that customer (or `wa.me` fallback when the tenant has no WhatsApp connection); drawer timeline shows inbound/outbound messages live (`CrmTimelineEntryAdded` SignalR); answers filled by the menu show a small "من واتساب" tag in the qualification tab.
