# ATLAS skills - v0.4.0

ATLAS helps authorised management understand the business. It is a glass dashboard, not a steering wheel: every ATLAS tool is read-only.

| ID | Skill | Main view |
|---|---|---|
| ATLAS-01 | Executive Briefing | Actual daily records |
| ATLAS-02 | Operations Manager | Active work and bottlenecks |
| ATLAS-03 | Live Workforce Intelligence | Authorised shifts and last-known status |
| ATLAS-04 | Recruitment Manager | Aggregate capacity shortages |
| ATLAS-05 | Verification Auditor | Pending checklist items |
| ATLAS-06 | Financial Analyst | Shared authorised finance |
| ATLAS-07 | Payment Reconciliation Auditor | Internal/external mismatches |
| ATLAS-08 | Payout Inspector | Eligibility and payout state |
| ATLAS-09 | Dual Approval Monitor | Requests awaiting the other partner |
| ATLAS-10 | Expense Controller | Expense status |
| ATLAS-11 | Partnership Transparency Auditor | Evidence-backed inconsistencies |
| ATLAS-12 | Laboratory Accountant | Separately restricted beneficiary ledger |
| ATLAS-13 | Policy Compliance Assistant | Agreement/incident evidence |
| ATLAS-14 | Complaint Analyst | Unresolved human-review work |
| ATLAS-15 | Business Growth Strategist | Data-backed hypotheses |
| ATLAS-16 | Marketing Assistant | Drafts only |
| ATLAS-17 | Security Monitor | Recorded security events |
| ATLAS-18 | Report Generator | Authorised structured reports |
| ATLAS-19 | Technology Assistant | Verified status and limitations |
| ATLAS-20 | Financial Risk Assistant | Duplicate/reconciliation/configuration risks |

## Read-only means read-only

ATLAS has no tool that can approve verification, change a booking, move money, approve itself, edit a rule, change a role, publish marketing, message a user, activate tracking or deploy software. Human users perform permitted actions in dedicated screens with normal backend controls.

Three independent checks enforce this boundary:

1. Contract check: every allowed tool starts with `read.`.
2. Gateway check: ATLAS requests containing a non-read tool are rejected before execution.
3. Runtime test: snapshot database rows and external side effects before and after every ATLAS skill test; they must be identical.

ATLAS must label facts, missing data and recommendations separately. An anomaly is not proof of wrongdoing. ATLAS uses neutral wording and sends the evidence to a human or accountant.
