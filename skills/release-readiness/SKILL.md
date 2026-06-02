# Skill: release-readiness

> Turns release governance evidence into a defensible go / conditional-go / no-go decision, rendered as a dashboard, an Outlook email, and a Confluence-ready record.

## Purpose
Assess whether release `R2026.06` of `ENTERPRISE_APP` is ready to deploy. The Skill evaluates the standing governance criteria (scope complete, SIT passed, UAT signed off, rollback plan, deployment window confirmed), rolls them up to a RAG status, and produces a **go / conditional-go / no-go** recommendation with a written rationale. Outputs are release-level records that justify the decision three months later.

## Data Sources (read-only)
- **Confluence — PRIMARY.** Source of the release/governance pages: SIT and UAT cycle results, sign-off records, rollback plan, deployment window / change-calendar entry. Read via MCP tools in deployment; via `examples/release-readiness.example.json` in this repo.
- **Jira — SECONDARY.** Scope and open-risk evidence: tickets in the release fix-version, their status, and unresolved blockers/dependencies.
- **Bitbucket — EVIDENCE.** PR merge state for release-scope tickets (corroborates "scope complete").
- **Writes: None.** This Skill is read-only. It does not mutate Confluence, Jira, or Bitbucket. The Confluence-ready markdown is *produced as a file for a human to publish* — the Skill does not write it back itself unless a guarded write-back mode is explicitly opted in (see [../../docs/safety-and-anonymization.md §3](../../docs/safety-and-anonymization.md#3-read-only-by-default--write-back-opt-in)).

## Preconditions
- Release `R2026.06` is defined with a target date.
- The governance pages exist in Confluence (SIT, UAT, rollback, deployment window).
- Jira and Bitbucket are reachable read-only.
- If any precondition is not met, STOP and report which one. Do not produce a decision or any output.

## Procedure (deterministic, ordered)
1. **Load knowledge.** Read [../../knowledge/risk-classification.md](../../knowledge/risk-classification.md) and [../../knowledge/release-governance.md](../../knowledge/release-governance.md). Do NOT redefine risk rules here.
2. **Collect (read-only).** From Confluence, read the SIT result, UAT result, sign-off records, rollback plan, and deployment window. From Jira, read the release-scope tickets and any open risks/blockers. From Bitbucket, read PR merge state for scope tickets. Record where each fact came from (this becomes `criteria[].evidence`).
3. **Normalize.** Reduce the evidence to the standing governance criteria, each with a `name`, an `evidence` string (its source), and optionally an `owner` and `requiredAction`. Reduce open risks to `{key, summary, risk, owner, mitigation}`. Capture the deployment window as `{confirmed, start, end}`.
4. **Classify each criterion.** Apply the shared risk rules to set each criterion's `status` to `red|amber|green`, reporting the highest applicable status ([risk model §1](../../knowledge/risk-classification.md#1-status-meaning)). Name these edge cases explicitly:
   - SIT failed, UAT failed, rollback plan missing, deployment window not confirmed, or a critical dependency unresolved → **RED** ([risk model §2](../../knowledge/risk-classification.md#2-red-rules)).
   - SIT pending, UAT pending, or documentation incomplete → **AMBER** ([risk model §3](../../knowledge/risk-classification.md#3-amber-rules)).
   - Scope done + merged, tests passed, sign-off completed, no open dependency → **GREEN** ([risk model §4](../../knowledge/risk-classification.md#4-green-rules)).
   Set a default `requiredAction` per the status→action mapping ([risk model §6](../../knowledge/risk-classification.md#6-required-action-mapping)) where one is needed.
5. **Classify each open risk.** Set `risk` to `red|amber|green` using the same shared rules.
6. **Roll up RAG.** Compute `rag.overall` and `rag.counts` over the **criteria** using the aggregation rules ([risk model §5](../../knowledge/risk-classification.md#5-aggregation-roll-up)): RED if any criterion is RED; else AMBER if any is AMBER; else GREEN. Counts must sum to the number of criteria.
7. **Decide.** Derive `decision.recommendation` deterministically from the criteria:
   - Any criterion RED → **no-go**, UNLESS every RED has a concrete, owned `requiredAction` with a date before the deployment window, in which case → **conditional-go**.
   - No RED but at least one AMBER → **conditional-go**.
   - All GREEN and the deployment window is confirmed → **go**.
   Write `decision.rationale` as 1–3 sentences naming the specific RED/AMBER criteria and what must close.
8. **Assemble intermediate JSON.** Build the object defined by the schema below. Set `meta.skill` = `"release-readiness"`, `meta.application` = `"ENTERPRISE_APP"`, `meta.generatedAt`, and `meta.sources` to the sources used.
9. **Validate.** Validate against [../../shared/schemas/release-readiness.schema.json](../../shared/schemas/release-readiness.schema.json). All status/risk literals are lowercase `red|amber|green`; `decision.recommendation` is one of `go|conditional-go|no-go`. If validation FAILS, STOP. Render nothing from invalid state.
10. **Build the email model.** Derive an [outlook-email](../../shared/schemas/outlook-email.schema.json) object (`meta.skill` = `"release-readiness"`) from the validated readiness JSON: subject, `ragBadge`, one-line `summary`, table sections for criteria and open risks, and a `callToAction`. Validate it against the email schema; if it fails, STOP.
11. **Render.** Feed the validated JSON into the templates (see Output rendering): dashboard, email, and Confluence markdown.
12. **Apply output policy.** Persist per [../../docs/output-policy.md](../../docs/output-policy.md): release-level (see Output policy).

## Intermediate JSON model
Schema: [../../shared/schemas/release-readiness.schema.json](../../shared/schemas/release-readiness.schema.json)

Top-level shape: `meta`, `release {name, targetDate, releaseManager?, deploymentWindow?}`, `decision {recommendation, rationale}`, `rag {overall, counts}`, `criteria[]`, and optional `openRisks[]`. Each criterion: `name`, `status`, `evidence` (required) plus optional `owner`, `requiredAction`. Each open risk: `key`, `summary`, `risk` (required) plus optional `owner`, `mitigation`. The email is a second model validated against [../../shared/schemas/outlook-email.schema.json](../../shared/schemas/outlook-email.schema.json). All risk literals are lowercase. **If either model fails validation, stop — render nothing from invalid state.**

## Output rendering
- Templates used:
  - Dashboard — [../../shared/templates/html/release-readiness-dashboard.html](../../shared/templates/html/release-readiness-dashboard.html) (shared CSS [../../shared/templates/css/enterprise-dashboard.css](../../shared/templates/css/enterprise-dashboard.css)).
  - Outlook email — [../../shared/templates/email/release-readiness-email.html](../../shared/templates/email/release-readiness-email.html) (inline-CSS, table-based, Outlook-safe).
  - Confluence markdown — [../../shared/templates/markdown/confluence-release-summary.md](../../shared/templates/markdown/confluence-release-summary.md).
- Output types produced: **interactive HTML dashboard** + **Outlook-compatible email** + **Confluence-ready markdown**. Rendering is a pure function of the validated JSON.

## Output policy
- Persistence level: **release-level** (kept for the release cycle; passes the 3-month test).
- Destination: local HTML dashboard; email to delivery stakeholders / release sign-off group; markdown published to the release Confluence space as the durable readiness record. Keep the validated intermediate JSON alongside the published record for traceability.
- See [../../docs/output-policy.md](../../docs/output-policy.md) for the governing 3-month value rule and audit considerations.

## Safety / guardrails
- Read-only by default; no write-back to source systems. Publishing the markdown to Confluence is a human action (or a guarded, explicitly opted-in write-back mode), never an automatic side effect.
- Anonymization: only canonical fake data — `ENTERPRISE_APP`, `APP-123/456/789/1011`, `R2026.06`, `Charlie/Alice/Bob`, ISO `2026-06-XX` dates. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).

## Portability notes
The Skill is defined by capabilities: a *knowledge/wiki* source for governance evidence (Confluence → Azure DevOps Wiki, GitHub/GitLab wiki, SharePoint), an *issue tracker* for scope and risks (Jira → Azure DevOps Boards, GitHub/GitLab Issues), and a *source/PR system* for merge evidence (Bitbucket → GitHub, GitLab, Azure Repos). Replace each read-only connector; steps 3–12 — normalize, classify, decide, validate, render — are unchanged because they depend only on the normalized criteria and the shared risk model.

## Examples
- [examples/release-readiness.example.json](examples/release-readiness.example.json) — validated readiness model (conditional-go).
- [examples/email.example.json](examples/email.example.json) — validated Outlook email model.
- [examples/confluence-summary.example.md](examples/confluence-summary.example.md) — rendered Confluence markdown.
