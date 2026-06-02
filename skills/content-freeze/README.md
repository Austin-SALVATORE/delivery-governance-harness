# Content Freeze Skill

**What:** A deterministic, read-only SOP that prepares content-freeze meeting materials for `R2026.06` — a per-ticket freeze table, an interactive HTML dashboard, and an Outlook email — all classified against the shared risk model.

**Why / when to use:** Run it ahead of the content-freeze checkpoint to decide what is genuinely freeze-ready. It builds one row per release-scope ticket showing status, PR state, test state, and sign-off state, rolls them into a RAG, and gives each row a concrete Required Action — a record that still explains the freeze decision three months later.

## Inputs
- **Jira (required):** release-scope tickets — key, summary, assignee, status, priority, sign-off state.
- **Bitbucket (required, evidence):** PR merge state and test/build evidence per ticket.
- **Confluence (optional):** freeze checklist / sign-off register for corroboration.

## Outputs
- **Freeze table** — per-ticket operational report with columns: Jira, Summary, Assignee, Status, Priority, PR Status, Test Status, Sign-Off Status, Risk, Required Action.
- **Interactive HTML dashboard** — [../../shared/templates/html/content-freeze-dashboard.html](../../shared/templates/html/content-freeze-dashboard.html).
- **Outlook email** — [../../shared/templates/email/content-freeze-email.html](../../shared/templates/email/content-freeze-email.html).

## Persistence
**Release-level.** Local dashboard and freeze table; email sent to stakeholders for the freeze decision. Keep the validated JSON alongside for traceability. Read-only — sending the email is a human action, never an automatic write-back.

## How to run
1. Confirm preconditions: `R2026.06` defined with a `freezeDate`; release-scope tickets exist; Jira/Bitbucket reachable read-only.
2. Follow the numbered procedure in [SKILL.md](./SKILL.md): load risk model → collect → normalize → classify each row → derive Required Action → roll up RAG → assemble JSON → validate against [the schema](../../shared/schemas/content-freeze.schema.json) → build & validate the [email model](../../shared/schemas/outlook-email.schema.json) → render.
3. If either model fails schema validation, stop — render nothing.

## Column → risk mapping (summary)
- PR not merged near freeze, test failed, sign-off rejected, or release-critical Blocked → **RED**.
- PR open/in review, test pending, sign-off pending, in progress near freeze, or missing assignee → **AMBER**.
- Done + merged + tests passed + signed off, no open dependency → **GREEN**.

See [knowledge/risk-classification.md](../../knowledge/risk-classification.md) for the authoritative rules.

## Examples
- [examples/content-freeze.example.json](examples/content-freeze.example.json) — validated freeze model (red/amber/green rows).
- [examples/email.example.json](examples/email.example.json) — validated Outlook email model.
- [examples/freeze-table.example.md](examples/freeze-table.example.md) — the freeze table rendered as markdown.

> All data is illustrative fake data. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).
