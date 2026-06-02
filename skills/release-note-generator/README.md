# Release Note Generator Skill

**What:** A deterministic, read-only SOP that turns completed Jira scope and Bitbucket technical evidence into a **Confluence-ready release note** plus an **Outlook announcement email** — both pure renders of one validated intermediate JSON model.

**Why / when to use:** Run it once a release (`R2026.06`) is complete to produce the durable, auditable release note and the stakeholder announcement. It categorizes every shipped ticket into the right section, surfaces anything still open as a Known Issue or Open Risk, and documents how to deploy and roll back.

## Inputs
- **Jira (required):** completed/deferred scope for fix-version `R2026.06` — key, summary, issue type, status, assignee.
- **Bitbucket (evidence):** merged PRs for the release-scope tickets (Technical Changes + ship confirmation).
- **Confluence (optional):** deployment window, rollback plan, known-issue context.

## Outputs
- **Confluence-ready markdown** (the release note) — [../../shared/templates/markdown/confluence-release-summary.md](../../shared/templates/markdown/confluence-release-summary.md).
- **Outlook-compatible email** (the announcement) — [../../shared/templates/email/release-readiness-email.html](../../shared/templates/email/release-readiness-email.html).

The release note always contains, in order: **Overview, New Features, Bug Fixes, Technical Changes, Known Issues, Deployment Notes, Rollback Notes, Open Risks.**

## Persistence
**Release-level.** Markdown published to the release Confluence space as the durable record; email sent to stakeholders. Keep the validated JSON alongside the note for traceability. Read-only — publishing is a human action, never an automatic write-back.

## How to run
1. Confirm preconditions: `R2026.06` fix-version defined with at least one resolved issue; Jira/Bitbucket reachable read-only.
2. Follow the numbered procedure in [SKILL.md](./SKILL.md): load risk knowledge → collect → normalize → categorize each issue into a section → classify risk → roll up RAG → assemble deployment/rollback notes → assemble JSON → validate against [the schema](../../shared/schemas/release-note-generator.schema.json) → build & validate the [email model](../../shared/schemas/outlook-email.schema.json) → render.
3. If either model fails schema validation, stop — render nothing.

## Section mapping (summary)
- Not resolved → **Known Issues**; Bug → **Bug Fixes**; Technical/Task → **Technical Changes**; New Feature/Story → **New Features**.
- Any issue with risk `red`/`amber` → **Open Risks** (per the shared [risk model](../../knowledge/risk-classification.md)).

## Examples
- [examples/release-notes.example.md](examples/release-notes.example.md) — fully rendered release note for `R2026.06`.
- [examples/email.example.json](examples/email.example.json) — validated Outlook announcement email model.
- [examples/release-notes-email.example.html](examples/release-notes-email.example.html) — rendered announcement email.

> All data is illustrative fake data. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).
