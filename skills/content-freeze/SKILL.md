# Skill: content-freeze

> Turns release-scope delivery evidence into governed content-freeze meeting materials, so the freeze decision for `R2026.06` is made on a single, auditable picture of what is in, at risk, or blocking.

## Purpose
Prepare the materials for a content-freeze checkpoint of release `R2026.06` of `ENTERPRISE_APP`. The Skill builds one row per release-scope ticket — its status, PR state, test state, and sign-off state — classifies each row against the shared risk model, rolls them up to a RAG status, and renders a freeze table, an interactive dashboard, and an Outlook email for stakeholders. The output is a release-level record that still explains *why content was (or was not) frozen* three months later.

## Data Sources (read-only)
- **Jira — REQUIRED.** Source of the release-scope tickets (fix-version `R2026.06`): key, summary, assignee, status, priority, and sign-off state. Read via MCP tools in deployment; via `examples/content-freeze.example.json` in this repo.
- **Bitbucket — REQUIRED (evidence).** PR merge state and test/build evidence per ticket (`prStatus`, `testStatus`). Corroborates whether a ticket is genuinely freeze-ready.
- **Confluence — OPTIONAL.** Read-only enrichment (e.g. the freeze checklist or sign-off register) when available. If absent, classify on Jira + Bitbucket fields alone.
- **Writes: None.** This Skill is read-only. It does not mutate Jira, Bitbucket, or Confluence. The email and table are produced as files for a human to send/publish — the Skill does not write them back itself unless a guarded write-back mode is explicitly opted in (see [../../docs/safety-and-anonymization.md §3](../../docs/safety-and-anonymization.md#3-read-only-by-default--write-back-opt-in)).

## Preconditions
- Release `R2026.06` is defined and has a `freezeDate`.
- A non-empty set of release-scope tickets exists in Jira for `ENTERPRISE_APP`.
- Jira and Bitbucket are reachable read-only.
- If any precondition is not met, STOP and report which one. Do not produce any output.

## Procedure (deterministic, ordered)
1. **Load knowledge.** Read [../../knowledge/risk-classification.md](../../knowledge/risk-classification.md). Do NOT redefine risk rules here.
2. **Collect (read-only).** From Jira, fetch every ticket in the `R2026.06` fix-version. For each ticket capture: key, summary, assignee, status, priority, and sign-off state. From Bitbucket, fetch PR merge state and test/build evidence per ticket. If Confluence is available, read the freeze checklist / sign-off register for corroboration.
3. **Normalize.** Map each raw record to one freeze row with these fields: `key`, `summary`, `assignee`, `status`, `priority` (`Low|Medium|High|Critical`), `prStatus` (`None|Open|In Review|Merged`), `testStatus` (`Not Started|In Progress|Passed|Failed`), `signOffStatus` (`Pending|Approved|Rejected`). Drop vendor-specific fields. If a ticket has no assignee, leave `assignee` unset (do not invent one).
4. **Classify each row.** Apply the shared risk rules to set each row's `risk` to `red|amber|green`, always reporting the highest applicable status ([risk model §1](../../knowledge/risk-classification.md#1-status-meaning)). The freeze columns map to the shared rules as follows — name these edge cases explicitly:
   - `status = Blocked` on a release-critical ticket, **or** `prStatus` is not `Merged` close to the freeze, **or** `testStatus = Failed` (SIT/test failed), **or** `signOffStatus = Rejected` → **RED** ([risk model §2](../../knowledge/risk-classification.md#2-red-rules)).
   - `status = In Progress` near freeze, **or** `prStatus = Open`/`In Review` (PR open but progressing), **or** `testStatus = Not Started`/`In Progress` (SIT pending), **or** `signOffStatus = Pending`, **or** missing `assignee` → **AMBER** ([risk model §3](../../knowledge/risk-classification.md#3-amber-rules)).
   - `status = Done` **and** `prStatus = Merged` **and** `testStatus = Passed` **and** `signOffStatus = Approved` with no open dependency → **GREEN** ([risk model §4](../../knowledge/risk-classification.md#4-green-rules)).
5. **Derive `requiredAction` per row.** Set a default action from the status→action mapping ([risk model §6](../../knowledge/risk-classification.md#6-required-action-mapping)): RED → escalate to the Release Manager (`Charlie`) and resolve or formally accept the risk; AMBER → assign an owner and confirm an ETA before freeze; GREEN → no action, keep monitoring. Make the action concrete by naming the specific gap (e.g. *"Merge PR and re-run SIT before freeze"*). A human reviewer may override these defaults.
6. **Roll up RAG.** Compute `rag.overall` and `rag.counts` over the rows using the aggregation rules ([risk model §5](../../knowledge/risk-classification.md#5-aggregation-roll-up)): RED if any row is RED; else AMBER if any is AMBER; else GREEN. Counts must sum to the number of rows.
7. **Assemble intermediate JSON.** Build the object defined by the schema below. Set `meta.skill` = `"content-freeze"`, `meta.application` = `"ENTERPRISE_APP"`, `meta.generatedAt` to the current date-time, and `meta.sources` to the sources actually used (subset of `jira|confluence|bitbucket`). Set `release.name` = `"R2026.06"` and `freezeDate` to the freeze date.
8. **Validate.** Validate against [../../shared/schemas/content-freeze.schema.json](../../shared/schemas/content-freeze.schema.json). All risk literals are lowercase `red|amber|green`. If validation FAILS, STOP. Render nothing from invalid state.
9. **Build the email model.** Derive an [outlook-email](../../shared/schemas/outlook-email.schema.json) object (`meta.skill` = `"content-freeze"`) from the validated freeze JSON: subject, `ragBadge` = `rag.overall`, a one-line `summary`, a table section for the freeze rows, and a `callToAction` owned by the Release Manager. Validate it against the email schema; if it fails, STOP.
10. **Render.** Feed the validated JSON into the templates (see Output rendering): freeze table, dashboard, and email.
11. **Apply output policy.** Persist per [../../docs/output-policy.md](../../docs/output-policy.md): release-level (see Output policy).

## Freeze table columns (EXACT)
The freeze table has exactly these columns, in this order. Each maps to the shared risk model as shown.

| Column | Source field | Risk-model mapping |
| --- | --- | --- |
| Jira | `key` | Identifier; no risk meaning. |
| Summary | `summary` | Context; no risk meaning. |
| Assignee | `assignee` | Missing assignee → **AMBER** ([§3](../../knowledge/risk-classification.md#3-amber-rules)). |
| Status | `status` | `Blocked` (release-critical) → **RED** ([§2](../../knowledge/risk-classification.md#2-red-rules)); `In Progress` near freeze → **AMBER** ([§3](../../knowledge/risk-classification.md#3-amber-rules)); `Done` → contributes to **GREEN** ([§4](../../knowledge/risk-classification.md#4-green-rules)). |
| Priority | `priority` | Influences whether a `Blocked`/open item is treated as release-critical for the RED rule. |
| PR Status | `prStatus` | Not `Merged` near freeze → **RED** ([§2](../../knowledge/risk-classification.md#2-red-rules)); `Open`/`In Review` → **AMBER** ([§3](../../knowledge/risk-classification.md#3-amber-rules)); `Merged` → contributes to **GREEN** ([§4](../../knowledge/risk-classification.md#4-green-rules)). |
| Test Status | `testStatus` | `Failed` (SIT failed) → **RED** ([§2](../../knowledge/risk-classification.md#2-red-rules)); `Not Started`/`In Progress` (SIT pending) → **AMBER** ([§3](../../knowledge/risk-classification.md#3-amber-rules)); `Passed` → contributes to **GREEN** ([§4](../../knowledge/risk-classification.md#4-green-rules)). |
| Sign-Off Status | `signOffStatus` | `Rejected` → **RED** ([§2](../../knowledge/risk-classification.md#2-red-rules)); `Pending` → **AMBER** ([§3](../../knowledge/risk-classification.md#3-amber-rules)); `Approved` → contributes to **GREEN** ([§4](../../knowledge/risk-classification.md#4-green-rules)). |
| Risk | `risk` | Highest applicable status across the row ([§1](../../knowledge/risk-classification.md#1-status-meaning)). |
| Required Action | `requiredAction` | Default from the status→action mapping ([§6](../../knowledge/risk-classification.md#6-required-action-mapping)), made concrete. |

## Intermediate JSON model
Schema: [../../shared/schemas/content-freeze.schema.json](../../shared/schemas/content-freeze.schema.json)

Top-level shape: `meta`, `release {name, targetDate?}`, `freezeDate`, `rag {overall, counts}`, and `rows[]`. Each row carries `key`, `summary`, `status`, `risk`, `requiredAction` (required) plus optional `assignee`, `priority`, `prStatus`, `testStatus`, `signOffStatus`. The email is a second model validated against [../../shared/schemas/outlook-email.schema.json](../../shared/schemas/outlook-email.schema.json). All risk literals are lowercase `red|amber|green`. **If either model fails validation, stop — render nothing from invalid state.**

## Output rendering
- Templates used:
  - Dashboard — [../../shared/templates/html/content-freeze-dashboard.html](../../shared/templates/html/content-freeze-dashboard.html) (self-contained; shared CSS [../../shared/templates/css/enterprise-dashboard.css](../../shared/templates/css/enterprise-dashboard.css)).
  - Outlook email — [../../shared/templates/email/content-freeze-email.html](../../shared/templates/email/content-freeze-email.html) (inline-CSS, table-based, Outlook-safe).
- Output types produced: **freeze table** + **interactive HTML dashboard** + **Outlook-compatible email**. The freeze table is the per-item operational report; rendering is a pure function of the validated JSON.

## Output policy
- Persistence level: **release-level** (kept for the release cycle; passes the 3-month test).
- Destination: local HTML dashboard and freeze table; email sent to delivery stakeholders for the freeze decision. Keep the validated intermediate JSON alongside the materials for traceability.
- See [../../docs/output-policy.md](../../docs/output-policy.md) for the governing 3-month value rule and audit considerations.

## Safety / guardrails
- Read-only by default; no write-back to source systems. Sending the email is a human action (or a guarded, explicitly opted-in write-back mode), never an automatic side effect.
- Anonymization: only canonical fake data — `ENTERPRISE_APP`, `APP-123/456/789/1011`, `R2026.06`, `Sprint 42`, `Alice/Bob/Charlie`, ISO `2026-06-XX` dates. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).

## Portability notes
The Skill is defined by capabilities, not vendors: an *issue tracker* for scope and sign-off (Jira → Azure DevOps Boards, GitHub/GitLab Issues), a *source/PR system* for merge and test evidence (Bitbucket → GitHub, GitLab, Azure Repos), and an optional *wiki* for the freeze checklist (Confluence → Azure DevOps Wiki, SharePoint). Swap each read-only connector; steps 3–11 — normalize, classify, derive actions, roll up, validate, render — are unchanged because they operate on the normalized freeze row and the shared risk model.

## Examples
- [examples/content-freeze.example.json](examples/content-freeze.example.json) — validated freeze model (Sprint 42 / R2026.06), red/amber/green rows.
- [examples/email.example.json](examples/email.example.json) — validated Outlook email model.
- [examples/freeze-table.example.md](examples/freeze-table.example.md) — the freeze table rendered as markdown.
