# Release Readiness Skill

**What:** A deterministic, read-only SOP that assesses release governance evidence and produces a **go / conditional-go / no-go** recommendation, rendered as an HTML dashboard, an Outlook email, and a Confluence-ready markdown record.

**Why / when to use:** Run it ahead of a release sign-off / CAB checkpoint to get a defensible readiness verdict for `R2026.06`. It evaluates the standing governance criteria — scope complete, SIT passed, UAT signed off, rollback plan, deployment window confirmed — rolls them into a RAG, and writes a rationale that still explains the decision three months later.

## Inputs
- **Confluence (primary):** SIT/UAT results, sign-offs, rollback plan, deployment window.
- **Jira (secondary):** release-scope tickets and open risks/blockers.
- **Bitbucket (evidence):** PR merge state for scope tickets.

## Outputs
- **HTML dashboard** — [../../shared/templates/html/release-readiness-dashboard.html](../../shared/templates/html/release-readiness-dashboard.html).
- **Outlook email** — [../../shared/templates/email/release-readiness-email.html](../../shared/templates/email/release-readiness-email.html).
- **Confluence-ready markdown** — [../../shared/templates/markdown/confluence-release-summary.md](../../shared/templates/markdown/confluence-release-summary.md).

## Persistence
**Release-level.** Local dashboard; email to stakeholders; markdown published to the release Confluence space as the durable record. Keep the validated JSON alongside it for traceability. Read-only — publishing is a human action, never an automatic write-back.

## How to run
1. Confirm preconditions: `R2026.06` defined with a target date; governance pages exist; Jira/Bitbucket reachable read-only.
2. Follow the numbered procedure in [SKILL.md](./SKILL.md): load risk + governance knowledge → collect → normalize → classify criteria & risks → roll up RAG → decide → assemble JSON → validate against [the schema](../../shared/schemas/release-readiness.schema.json) → build & validate the [email model](../../shared/schemas/outlook-email.schema.json) → render.
3. If either model fails schema validation, stop — render nothing.

## Decision model
- Any RED criterion → **no-go**, unless every RED has an owned, dated `requiredAction` before the deployment window → **conditional-go**.
- No RED, at least one AMBER → **conditional-go**.
- All GREEN and deployment window confirmed → **go**.

## Examples
- [examples/release-readiness.example.json](examples/release-readiness.example.json) — validated readiness model (conditional-go).
- [examples/email.example.json](examples/email.example.json) — validated Outlook email model.
- [examples/confluence-summary.example.md](examples/confluence-summary.example.md) — rendered Confluence markdown.

> All data is illustrative fake data. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).
