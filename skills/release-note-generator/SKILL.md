# Skill: release-note-generator

> Turns completed release scope and technical change evidence into a governed, Confluence-ready release note plus an Outlook announcement email.

## Purpose
Produce the human-readable **release note** for release `R2026.06` of `ENTERPRISE_APP`: what shipped (features, fixes), what changed technically, what is still open, and how to deploy and roll back. The note is the durable, auditable record of the release; the email announces it to stakeholders. Both are pure renders of one validated intermediate JSON model, so the same inputs always produce the same release note three months from now.

## Data Sources (read-only)
- **Jira — REQUIRED.** The completed (and any deferred) scope for the release fix-version `R2026.06`: each issue's `key`, `summary`, `issueType` (Story / New Feature / Bug / Task / Technical), `status`, `resolution`, `assignee`, `priority`, and flags (blocked, blocker, missing rollback, etc.). Read via MCP tools in deployment; via `examples/input.json`-style fixtures in this repo.
- **Bitbucket — EVIDENCE.** Merged pull requests for the release-scope tickets, used to populate the **Technical Changes** section and to corroborate that a ticket actually shipped (merge state). Read-only.
- **Confluence — OPTIONAL CONTEXT.** Existing release/governance pages (deployment window, rollback plan, known-issue notes) used to enrich Deployment Notes, Rollback Notes, and Known Issues. If absent, those sections fall back to Jira evidence only.
- **Writes: None.** This Skill is read-only. It does not mutate Jira, Bitbucket, or Confluence. The Confluence-ready markdown is *produced as a file for a human to publish* — the Skill never writes it back itself unless a guarded write-back mode is explicitly opted in (see [../../docs/safety-and-anonymization.md §3](../../docs/safety-and-anonymization.md#3-read-only-by-default--write-back-opt-in)).

## Preconditions
- Release `R2026.06` is defined with a fix-version in Jira.
- At least one Jira issue is resolved/completed against that fix-version (otherwise there is nothing to note).
- Jira is reachable read-only; Bitbucket is reachable read-only (Confluence optional).
- If any required precondition is not met, STOP and report which one. Do not produce a release note or any output.

## Procedure (deterministic, ordered)
1. **Load knowledge.** Read [../../knowledge/risk-classification.md](../../knowledge/risk-classification.md). Do NOT redefine risk rules here; the shared model is the only source of RED / AMBER / GREEN truth.
2. **Collect (read-only).** From Jira, read every issue in fix-version `R2026.06` with its `key`, `summary`, `issueType`, `status`, `resolution`, `assignee`, `priority`, and flags. From Bitbucket, read merged PRs linked to those tickets (title, key, merge state). From Confluence (if present), read the deployment window, rollback plan, and any known-issue notes. Record where each fact came from.
3. **Normalize.** Map each raw Jira record to the canonical item shape: `{ key, summary, issueType, status, assignee?, priority?, prMerged? }`. Map each Bitbucket PR to `{ key, summary, prMerged: true }`. Drop vendor-specific fields. Capture the deployment window as `{ confirmed, start, end }` and the rollback plan as a short note when available.
4. **Categorize each issue into exactly one section.** Apply these deterministic mapping rules **in order** and stop at the first match:
   1. **Status not resolved/done** (e.g. still In Progress, In Review, Blocked, Deferred) → **Known Issues**. The feature/fix did not ship in this release; record it as a known limitation or deferral.
   2. `issueType` is **Bug** (or **Defect**) and resolved → **Bug Fixes**.
   3. `issueType` is **Technical / Task / Chore / Tech-Debt** and resolved → **Technical Changes** (also list its merged PR as evidence).
   4. `issueType` is **New Feature / Story / Epic** and resolved → **New Features**.
   5. Any other resolved type → **Technical Changes** (default bucket; never silently drop an issue).
   Every collected issue MUST land in exactly one section. If an issue cannot be categorized, place it in **Known Issues** and note "uncategorized — review".
5. **Flag open risks via the shared risk model.** For every issue, compute `risk` = `red|amber|green` using ONLY the shared rules ([risk model §1–§4](../../knowledge/risk-classification.md#1-status-meaning)), reporting the highest applicable status. Name these edge cases explicitly:
   - A release-critical ticket blocked, an unresolved blocker, a PR not merged close to release, or a **missing rollback plan / unconfirmed deployment window** → **RED** ([risk model §2](../../knowledge/risk-classification.md#2-red-rules)).
   - In progress near freeze, missing ETA, no update > 2 working days, missing assignee, PR open but progressing, or documentation incomplete → **AMBER** ([risk model §3](../../knowledge/risk-classification.md#3-amber-rules)).
   - Done + merged + tests passed + sign-off + no open dependency → **GREEN** ([risk model §4](../../knowledge/risk-classification.md#4-green-rules)).
   An issue is an **Open Risk** if its `risk` is `red` or `amber`. Set a default `requiredAction` per the status→action mapping ([risk model §6](../../knowledge/risk-classification.md#6-required-action-mapping)).
6. **Roll up RAG.** Compute `rag.overall` and `rag.counts` over **all issues** using the aggregation rules ([risk model §5](../../knowledge/risk-classification.md#5-aggregation-roll-up)): RED if any issue is RED; else AMBER if any is AMBER; else GREEN. Counts must sum to the total issue count.
7. **Assemble Deployment & Rollback Notes.** From the deployment window and rollback plan, build the **Deployment Notes** (window, strategy, pre-checks) and **Rollback Notes** (trigger, procedure, owner, estimated time). If the deployment window is **not confirmed** or the **rollback plan is missing**, that condition is RED per step 5 and MUST surface as an Open Risk.
8. **Assemble intermediate JSON.** Build the release-note object defined by the schema below. Set `meta.skill` = `"release-note-generator"`, `meta.application` = `"ENTERPRISE_APP"`, `meta.generatedAt`, and `meta.sources` to the sources used. Populate `sections` for Overview, New Features, Bug Fixes, Technical Changes, Known Issues, Deployment Notes, Rollback Notes, and `openRisks[]`.
9. **Validate.** Validate against [../../shared/schemas/release-note-generator.schema.json](../../shared/schemas/release-note-generator.schema.json). All risk literals are lowercase `red|amber|green`. If validation FAILS, STOP. Render nothing from invalid state.
10. **Build the email model.** Derive an [outlook-email](../../shared/schemas/outlook-email.schema.json) object (`meta.skill` = `"release-note-generator"`) from the validated release-note JSON: subject, `ragBadge` (the rolled-up RAG), one-line `summary`, a **New Features list** section, a highlights/bug-fix **table** section, an Open Risks reference, a `callToAction`, and a `footer`. Validate it against the email schema; if it fails, STOP.
11. **Render.** Feed the validated JSON into the templates (see Output rendering): Confluence markdown and the Outlook email. Rendering is a pure function of the validated JSON — no reasoning happens after validation.
12. **Apply output policy.** Persist per [../../docs/output-policy.md](../../docs/output-policy.md): release-level (see Output policy).

## Section mapping reference (issue type / status → release-note section)

| Source condition | Release-note section |
| --- | --- |
| Any issue **not** resolved/done (In Progress, In Review, Blocked, Deferred) | **Known Issues** |
| `issueType` = Bug / Defect, resolved | **Bug Fixes** |
| `issueType` = Technical / Task / Chore / Tech-Debt, resolved (+ merged PR evidence) | **Technical Changes** |
| `issueType` = New Feature / Story / Epic, resolved | **New Features** |
| Any other resolved type | **Technical Changes** (default) |
| Deployment window + pre-checks (Confluence / Jira) | **Deployment Notes** |
| Rollback plan + trigger + owner (Confluence / Jira) | **Rollback Notes** |
| Roll-up narrative + RAG counts | **Overview** |
| Any issue with `risk` = red or amber | **Open Risks** (table, with Required Action) |

The release note ALWAYS contains all eight sections in this order: **Overview, New Features, Bug Fixes, Technical Changes, Known Issues, Deployment Notes, Rollback Notes, Open Risks.** A section with no items renders a "None this release" placeholder row — it is never omitted.

## Intermediate JSON model
Schema: [../../shared/schemas/release-note-generator.schema.json](../../shared/schemas/release-note-generator.schema.json)

Top-level shape: `meta {skill, generatedAt, application, sources?}`, `release {name, targetDate?, releaseManager?, deploymentWindow?}`, `rag {overall, counts}`, `overview` (narrative string), `newFeatures[]`, `bugFixes[]`, `technicalChanges[]`, `knownIssues[]`, `deploymentNotes` (string/list), `rollbackNotes` (string/list), and `openRisks[]`. Each release item: `key`, `summary` (required) plus optional `issueType`, `status`, `assignee`, `prMerged`. Each open risk: `key`, `summary`, `risk` (required) plus optional `owner`, `requiredAction`. The email is a second model validated against [../../shared/schemas/outlook-email.schema.json](../../shared/schemas/outlook-email.schema.json). All risk literals are lowercase. **If either model fails validation, stop — render nothing from invalid state.**

## Output rendering
- Templates used:
  - Confluence markdown — [../../shared/templates/markdown/confluence-release-summary.md](../../shared/templates/markdown/confluence-release-summary.md) (the shared release-summary structure; the release note reuses its headings, table, and callout conventions).
  - Outlook email — [../../shared/templates/email/release-readiness-email.html](../../shared/templates/email/release-readiness-email.html) (shared inline-CSS, table-based, Outlook-safe email template; the announcement reuses its header/badge/table/CTA/footer structure).
- Output types produced: **Confluence-ready markdown** (the release note) + **Outlook-compatible email** (the announcement). No HTML dashboard — a release note is a record, not an at-a-glance view.

## Output policy
- Persistence level: **release-level** (kept for the release cycle; passes the 3-month test).
- Destination: markdown published to the release Confluence space as the durable release note; email sent to delivery stakeholders announcing the release. Keep the validated intermediate JSON alongside the published note for traceability.
- See [../../docs/output-policy.md](../../docs/output-policy.md) for the governing 3-month value rule and audit considerations.

## Safety / guardrails
- Read-only by default; no write-back to source systems. Publishing the markdown to Confluence is a human action (or a guarded, explicitly opted-in write-back mode), never an automatic side effect.
- Anonymization: only canonical fake data — `ENTERPRISE_APP`, `APP-123/456/789/1011`, `R2026.06`, `Sprint 42`, `Alice/Bob/Charlie`, ISO `2026-06-XX` dates. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).

## Portability notes
The Skill is defined by capabilities: an *issue tracker* for completed scope (Jira → Azure DevOps Boards, GitHub/GitLab Issues), a *source/PR system* for technical-change evidence (Bitbucket → GitHub, GitLab, Azure Repos), and an optional *knowledge/wiki* source for deployment/rollback context (Confluence → Azure DevOps Wiki, SharePoint). Replace each read-only connector; steps 3–12 — normalize, categorize, classify, roll up, validate, render — are unchanged because they depend only on the normalized items and the shared risk model.

## Examples
- [examples/release-notes.example.md](examples/release-notes.example.md) — fully rendered Confluence-ready release note for `R2026.06` with all eight sections.
- [examples/email.example.json](examples/email.example.json) — validated Outlook announcement email model (`meta.skill = "release-note-generator"`).
- [examples/release-notes-email.example.html](examples/release-notes-email.example.html) — rendered Outlook-compatible announcement email.
