# كتالوج الـ API بتاع CRM v2

كل endpoint جديد أو اتغير، في جدول واحد. الـ JSON الكامل للـ request والـ response موجود في المهمة المذكورة في آخر عمود. كل الـ routes محتاجة tenant user عامل sign-in والـ permission المكتوبة؛ ومجموعتين الـ `api/public/*` الاتنين anonymous بـ random token وexpiry وrate limit.

| Method | Route | Permission | Sprint | Task |
|---|---|---|---|---|
| GET | `api/crm/access/me` | أي `Crm.*` | S1 | CRM-ADM02-BE |
| GET | `api/workflow/service-flow-designer/crm/{entity}/{service}` | `Crm.WorkflowDesigner.Manage` | S2 | CRM-WF01-BE |
| PUT | `api/workflow/service-flow-designer/crm/{entity}/{service}/draft` | `Crm.WorkflowDesigner.Manage` | S2 | CRM-WF01-BE |
| POST | `api/workflow/service-flow-designer/crm/{entity}/{service}/publish` | `Crm.WorkflowDesigner.Manage` | S2 | CRM-WF01-BE |
| POST | `api/workflow/service-flow-designer/crm/reset` | `Crm.WorkflowDesigner.Manage` | S2 | CRM-WF01-BE |
| GET | `api/crm/sales-teams` | `Crm.SalesTeams.View` | S2 | CRM-WF03-BE |
| POST / PUT | `api/crm/sales-teams`, `api/crm/sales-teams/{id}` | `Crm.SalesTeams.Manage` | S2 | CRM-WF03-BE |
| POST | `api/crm/sales-teams/{id}/deactivate` | `Crm.SalesTeams.Manage` | S2 | CRM-WF03-BE |
| GET / PUT | `api/crm/distribution-settings` | `Crm.DistributionRules.View` / `.Edit` | S2 | CRM-WF03-BE |
| GET | `api/crm/distribution-rules` | `Crm.DistributionRules.View` | S2 | CRM-WF03-BE |
| POST | `api/crm/distribution-rules` | `Crm.DistributionRules.Create` | S2 | CRM-WF03-BE |
| PUT | `api/crm/distribution-rules/{id}` | `Crm.DistributionRules.Edit` | S2 | CRM-WF03-BE |
| DELETE | `api/crm/distribution-rules/{id}` | `Crm.DistributionRules.Delete` | S2 | CRM-WF03-BE |
| PUT | `api/crm/distribution-rules/order` | `Crm.DistributionRules.Edit` | S2 | CRM-WF03-BE |
| POST | `api/crm/leads/customer-matches` (route موجود) | `Crm.Leads.CreateManual` | S3 | CRM-ENG-INTAKE-BE |
| POST | `api/crm/leads/inquiries` (route موجود) | `Crm.Leads.CreateManual` | S3 | CRM-ENG-INTAKE-BE |
| GET | `api/crm/pipelines/board` | `Crm.Leads.View*` / `Crm.Opportunities.View*` | S3 | CRM-WF05-BE-BOARD |
| GET | `api/crm/pipelines/columns/{stageId}/cards` | نفس اللي فوق | S3 | CRM-WF05-BE-BOARD |
| GET | `api/crm/pipelines/cards/{entityType}/{id}/transition-gates` | permission العرض بتاعة الـ entity | S3 | CRM-WF05-BE-GATES |
| PATCH | `api/crm/pipelines/cards/{entityType}/{id}/stage` | permission الأكشن | S3 | CRM-WF05-BE-GATES |
| GET | `api/crm/pipelines/cards/{entityType}/{id}/journey` | العرض + `Crm.Timeline.View` | S3 | CRM-WF05-BE-JOURNEY |
| GET | `api/crm/pipelines/control-tower` | `Crm.ControlTower.View` | S3 | CRM-WF05-BE-JOURNEY |
| GET | `api/crm/leads/match-reviews` (موجود) | `Crm.Leads.ResolveDuplicates` | S4 | CRM-ENG05-BE |
| GET | `api/crm/leads/match-reviews/{id}` (موجود) | `Crm.Leads.ResolveDuplicates` | S4 | CRM-ENG05-BE |
| POST | `api/crm/leads/match-reviews/{id}/decision` (موجود) | `Crm.Leads.ResolveDuplicates` | S4 | CRM-ENG05-BE |
| POST | `api/crm/leads/match-reviews/{id}/undo-merge` | `Crm.Leads.ResolveDuplicates` | S4 | CRM-ENG05-BE |
| GET | `api/crm/inbound-events/set-aside` | `Crm.SetAside.Manage` | S4 | CRM-ENG05-BE |
| POST | `api/crm/inbound-events/{id}/restore` | `Crm.SetAside.Manage` | S4 | CRM-ENG05-BE |
| GET / PUT | `api/crm/priority-settings` | `Crm.PrioritySettings.Manage` | S4 | CRM-ENG05-BE |
| GET | `api/crm/leads/{id}` (موجود) | `Crm.Leads.View*` | S4 | CRM-SW04-FE-DRAWER |
| POST | `api/crm/leads/bulk/reassign` | `Crm.Leads.BulkActions` + `Crm.Leads.Reassign` | S4 | CRM-SW04-BE |
| POST | `api/crm/leads/bulk/close` | `Crm.Leads.BulkActions` + `Crm.Leads.Close` | S4 | CRM-SW04-BE |
| GET | `api/crm/leads/export` | `Crm.Export` | S4 | CRM-SW04-BE |
| POST | `api/crm/contact-attempts` | `Crm.Leads.LogContact` | S4 | CRM-SW06-BE |
| GET | `api/crm/leads/{id}/eligible-owners` | `Crm.Leads.Reassign` | S5 | CRM-SW07-BE |
| POST | `api/crm/leads/{id}/assign` | `Crm.Leads.Reassign` | S5 | CRM-SW07-BE |
| GET | `api/crm/leads/{id}/qualification-form` | `Crm.Leads.Qualify` | S5 | CRM-SW08-BE |
| POST | `api/crm/leads/{id}/qualify` | `Crm.Leads.Qualify` | S5 | CRM-SW08-BE |
| POST | `api/crm/leads/{id}/nurturing/postpone` | `Crm.Leads.ManageNurturing` | S5 | CRM-SW09-BE |
| POST | `api/crm/leads/{id}/nurturing/correct-date` | `Crm.Leads.CorrectFollowUpDate` | S5 | CRM-SW09-BE |
| POST | `api/crm/leads/{id}/close` | `Crm.Leads.Close` | S5 | CRM-SW10 |
| GET | `api/crm/tasks` | `Crm.Tasks.View` | S5 | CRM-SW14-BE |
| POST | `api/crm/tasks` | `Crm.Tasks.Create` | S5 | CRM-SW14-BE |
| PUT | `api/crm/tasks/{id}` | `Crm.Tasks.EditManual` | S5 | CRM-SW14-BE |
| POST | `api/crm/tasks/{id}/reschedule` | `Crm.Tasks.RescheduleManual` | S5 | CRM-SW14-BE |
| POST | `api/crm/tasks/{id}/cancel` | `Crm.Tasks.CancelManual` | S5 | CRM-SW14-BE |
| POST | `api/crm/tasks/{id}/complete` | `Crm.Tasks.Complete` | S5 | CRM-SW14-BE |
| POST | `api/crm/tasks/{id}/correct-date` | `Crm.Tasks.CorrectAutoDate` | S5 | CRM-SW14-BE |
| GET | `api/crm/follow-up-plans` | `Crm.Tasks.View` | S5 | CRM-SW15-BE |
| GET | `api/crm/opportunities/{id}` | `Crm.Opportunities.View*` | S6 | CRM-SW11-BE |
| POST | `api/crm/opportunities` | `Crm.Opportunities.CreateDirect` | S6 | CRM-SW11-BE |
| GET | `api/crm/opportunities/{id}/cv-catalog` | `Crm.Opportunities.PresentOptions` | S6 | CRM-CVSHARE-BE |
| POST | `api/crm/opportunities/{id}/cv-shares` | `Crm.Opportunities.PresentOptions` | S6 | CRM-CVSHARE-BE |
| POST | `api/crm/cv-shares/{shareId}/revoke` | `Crm.Opportunities.PresentOptions` | S6 | CRM-CVSHARE-BE |
| GET | `api/public/crm/cv-shares/{token}` | anonymous (بالـ token) | S6 | CRM-CVSHARE-BE |
| POST | `api/public/crm/cv-shares/{token}/select` | anonymous (بالـ token) | S6 | CRM-CVSHARE-BE |
| POST | `api/crm/opportunities/{id}/selection` | `Crm.Opportunities.RecordSelection` | S6 | CRM-SW12-BE |
| POST | `api/crm/opportunities/{id}/lost` | `Crm.Opportunities.CloseLost` | S6 | CRM-SW13-BE |
| GET | `api/crm/today` | `Crm.Today.View` | S6 | CRM-SW16-BE |
| GET | `api/crm/today/kpis` | `Crm.Today.View` | S6 | CRM-SW16-BE |
| GET | `api/crm/activity-log` | `Crm.ActivityLog.View` | S6 | CRM-SW17-BE |
| GET | `api/crm/activity-log/employees` | `Crm.ActivityLog.View` | S6 | CRM-SW17-BE |
| GET | `api/crm/integration-events` | `Crm.SetAside.Manage` | S7 | CRM-LNK10-BE |
| POST | `api/crm/integration-events/{id}/retry` | `Crm.SetAside.Manage` | S7 | CRM-LNK10-BE |
| GET | `api/crm/opportunities/{id}/request-handoff` | `Crm.Opportunities.CreateRequest` | S7 | CRM-LNK03-BE |
| GET | `api/crm/association-reviews` | `Crm.Leads.ResolveDuplicates` | S7 | CRM-LNK04-BE |
| GET | `api/crm/association-reviews/{id}` | `Crm.Leads.ResolveDuplicates` | S7 | CRM-LNK04-BE |
| POST | `api/crm/association-reviews/{id}/decision` | `Crm.Leads.ResolveDuplicates` | S7 | CRM-LNK04-BE |
| GET / PUT | `api/crm/whatsapp/qualification-menu` | `Crm.QualificationFields.Edit` | S7 | CRM-WA03-BE |
| GET | `api/crm/campaigns` | `Crm.Campaigns.View` | S8 | CRM-CMP-BE |
| GET | `api/crm/campaigns/{id}` | `Crm.Campaigns.View` | S8 | CRM-CMP-BE |
| POST | `api/crm/campaigns` | `Crm.Campaigns.Create` | S8 | CRM-CMP-BE |
| PUT | `api/crm/campaigns/{id}` | `Crm.Campaigns.Edit` | S8 | CRM-CMP-BE |
| POST | `api/crm/campaigns/{id}/submit` | `Crm.Campaigns.Edit` | S8 | CRM-CMP-BE |
| POST | `api/crm/campaigns/{id}/approve` | `Crm.Campaigns.Approve` | S8 | CRM-CMP-BE |
| POST | `api/crm/campaigns/{id}/reject` | `Crm.Campaigns.Approve` | S8 | CRM-CMP-BE |
| POST | `api/crm/campaigns/{id}/pause`, `/resume`, `/cancel` | `Crm.Campaigns.Edit` | S8 | CRM-CMP-BE |
| GET / POST | `api/crm/campaigns/{id}/spends` | `Crm.Campaigns.LogSpend` | S8 | CRM-CMP-SPEND-BE |
| DELETE | `api/crm/campaigns/{id}/spends/{spendId}` | `Crm.Campaigns.LogSpend` | S8 | CRM-CMP-SPEND-BE |
| GET | `api/crm/campaigns/{id}/metrics` | `Crm.Campaigns.View` | S8 | CRM-CMP-SPEND-BE |
| GET | `api/crm/winback/candidates` | `Crm.Campaigns.View` | S8 | CRM-WINBACK-BE |
| GET / PUT | `api/crm/winback/settings` | `Crm.Campaigns.Edit` | S8 | CRM-WINBACK-BE |
| GET / PUT | `api/crm/after-sale/settings` | `Crm.AfterSale.ManageSettings` | S9 | CRM-AFS01-BE |
| GET | `api/crm/after-sale/checkins` | `Crm.AfterSale.ExecuteCheckins` | S9 | CRM-AFS02-BE |
| GET | `api/crm/after-sale/lease-renewals` | `Crm.Opportunities.View*` | S9 | CRM-AFS02-BE |
| GET | `api/public/crm/surveys/{token}` | anonymous (بالـ token) | S9 | CRM-AFS03-04-BE |
| POST | `api/public/crm/surveys/{token}` | anonymous (بالـ token) | S9 | CRM-AFS03-04-BE |
| GET | `api/crm/after-sale/at-risk` | `Crm.AfterSale.ManageAtRisk` | S9 | CRM-AFS05-BE |
| POST | `api/crm/after-sale/at-risk/{id}/clear` | `Crm.AfterSale.ManageAtRisk` | S9 | CRM-AFS05-BE |
| GET | `api/crm/reports/funnel` | `Crm.Reports.ViewFunnel` | S9 | CRM-RPT01-BE |
| GET | `api/crm/reports/funnel/drilldown` | `Crm.Reports.ViewFunnel` | S9 | CRM-RPT01-BE |
| GET | `api/crm/reports/funnel/export` | `Crm.Reports.ViewFunnel` + `Crm.Export` | S9 | CRM-RPT01-BE |
| GET | `api/crm/reports/team-performance` | `Crm.Reports.ViewTeamPerformance` | S9 | CRM-RPT02-BE |
| GET | `api/crm/reports/team-performance/export` | `Crm.Reports.ViewTeamPerformance` + `Crm.Export` | S9 | CRM-RPT02-BE |

## أحداث الـ SignalR

| Event | Group | Payload | بيطلّعه |
|---|---|---|---|
| `CrmLeadCreated` | الفرع | `{ leadId, stageId, ownerId, service }` | CRM-ENG04-BE |
| `CrmLeadAssigned` | الـ user | `{ leadId }` | CRM-ENG04-BE, CRM-SW07-BE |
| `CrmSlaChanged` | الفرع | `{ entityType, entityId, status }` | CRM-WF02-BE |
| `CrmEntityStageChanged` | الفرع | `{ entityType, entityId, fromStageId, toStageId, rowVersion }` | CRM-WF04-BE |
| `CrmOpportunityCreated` | الفرع | `{ opportunityId, sourceLeadId }` | CRM-SW08-BE |
| `CrmCvSelected` | الـ user | `{ opportunityId, itemId }` | CRM-CVSHARE-BE |
| `CrmCvHoldExpired` | الـ user | `{ opportunityId }` | CRM-SW12-BE |
| `CrmOpportunityWon` | الفرع | `{ opportunityId }` | CRM-LNK05-BE |
| `CrmOpportunityReversed` | الفرع | `{ opportunityId, reason }` | CRM-LNK05-BE |
| `CrmTimelineEntryAdded` | الـ user (الـ owner) | `{ customerId, entityType, entityId, entryId }` | CRM-LNK08-09-BE, CRM-WA02-BE |

## أكواد الأخطاء

| Code | HTTP | بيطلع إمتى |
|---|---|---|
| `Crm.Errors.CrmNotEnabled` | 403 | الـ tenant قافل الـ CRM |
| `Crm.Errors.OutOfScope` | 404 / لكل item | record برّه الـ scope بتاع اللي بينادي |
| `Crm.Errors.ConcurrencyConflict` | 409 | `rowVersion` قديم |
| `Crm.Errors.FlowInvalid` | 422 | الـ validation بتاع الـ publish فشل |
| `Crm.Errors.TransitionBlocked` | 422 | بوابة وقفت تغيير الـ stage (`data.gates`) |
| `Crm.Errors.WonStageIsSystemOnly` | 422 | الـ user حاول ينقل لـ Won |
| `Crm.Errors.ActiveRequestBlocksLoss` | 422 | Lost وفيه طلب نشط |
| `Crm.Errors.QualificationIncomplete` | 422 | حقول ADM-06 ناقصة |
| `Crm.Errors.VisaPendingCannotQualify` | 422 | استقدام والتأشيرة لسه pending |
| `Crm.Errors.WrongLossCategory` | 400 | سبب من الـ category التانية |
| `Crm.Errors.TeamHasActiveRules` | 409 | deactivate/delete لتيم مستخدم في rule |
| `Crm.Errors.MemberNotInBranch` | 400 | عضو في التيم برّه فرع التيم |
| `Crm.Errors.DuplicatePriorityOrder` | 409 | اتنين rules بنفس الترتيب |
| `Crm.Errors.AssignToMeNotAllowed` | 400 | assign-to-me برّه الـ walk-in |
| `Crm.Errors.MergeUndoNotAllowed` | 409 | undo بعد 30 يوم أو بعد طلب جديد |
| `Crm.Errors.EventExpired` | 409 | restore لـ event أقدم من 90 يوم |
| `Crm.Errors.BulkLimitExceeded` | 400 | أكتر من 200 item |
| `Crm.Errors.ContactDateInFuture` | 400 | وقت التواصل بعد دلوقتي |
| `Crm.Errors.NextFollowUpRequired` | 400 | تاريخ المتابعة الجاية ناقص |
| `Crm.Errors.TaskAlreadyCompleted` | 409 | تاني log لنفس الـ Call task |
| `Crm.Errors.NoEligibleOwners` | 400 | مفيش rep يقدر ياخد الـ lead |
| `Crm.Errors.OwnerNotEligible` | 400 | الـ rep المختار مبقاش eligible |
| `Crm.Errors.LeadNotReassignable` | 409 | lead مقفول أو اتعمله convert |
| `Crm.Errors.StaleOwner` | 409 | الـ owner اتغير من ساعة ما الـ modal اتفتح |
| `Crm.Errors.LeadAlreadyConverted` | 409 | تاني qualify |
| `Crm.Errors.LeadClosed` | 409 | write على lead مقفول |
| `Crm.Errors.CallTaskRequiresContactLog` | 422 | إكمال Call task من غير log |
| `Crm.Errors.AutomaticTaskLocked` | 422 | تعديل task أوتوماتيك |
| `Crm.Errors.DirectOpportunityNotQualified` | 422 | الـ direct opportunity مش بتعدّي البوابة (`data.suggestLead`) |
| `Crm.Errors.CvNoLongerAvailable` | 409 | public select على CV محجوز |
| `Crm.Errors.SelectionLocked` | 409 | تغيير الاختيار بعد طلب/حجز |
| `Crm.Errors.RequestAlreadyLinked` | 409 | hand-off على opportunity مربوطة |
| `Crm.Errors.CustomerIncomplete` | 422 | عميل مسودة ناقص حقول |
| `Crm.Errors.CampaignKeyInUse` | 409 | الـ key على حملة نشطة تانية |
| `Crm.Errors.SelfApprovalNotAllowed` | 403 | اللي بيوافق هو صاحب الحملة |
| `Crm.Errors.SpendExceedsBudget` | 422 | المصروف أكتر من الـ budget |
| `Crm.Errors.SurveyAlreadyAnswered` | 409 | تاني إجابة |
| `Crm.Errors.SurveyExpired` | 410 | لينك survey منتهي |
| `Crm.Errors.InvalidDateRange` | 400 | `from > to` أو الفترة طويلة أوي |
