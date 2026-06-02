# Daily Scrum Skill

**What:** A deterministic, read-only SOP that turns the active sprint's Jira data into a transient stand-up view — an interactive HTML dashboard plus a short chat summary.

**Why / when to use:** Run it at (or just before) the Daily Scrum to see the team's RAG status, blockers, stale tickets (no update for more than 2 working days), and release-impacting work, grouped by assignee. It answers *"what needs attention today?"* — nothing more, nothing durable.

## Inputs
- **Jira (required):** sprint tickets — key, summary, assignee, status, priority, last-updated, blocker flag, release-impacting flag.
- **Confluence (optional):** sprint goal.
- **Bitbucket (optional):** PR state to refine risk.

## Outputs
- **Interactive HTML dashboard** rendered from [../../shared/templates/html/daily-scrum-dashboard.html](../../shared/templates/html/daily-scrum-dashboard.html): RAG summary, blockers, stale tickets, release-impacting items, assignee grouping, meeting notes, checkboxes, filters, `localStorage`, export-summary.
- **Chat summary** — a few lines for the team channel.

## Persistence
**Transient.** Local artifact + chat only. It does **not** write to Confluence (a daily snapshot fails the 3-month value test). Re-run to regenerate today's picture.

## How to run
1. Confirm preconditions: active `Sprint 42`, release `R2026.06`, Jira reachable read-only.
2. Follow the numbered procedure in [SKILL.md](./SKILL.md): load risk model → collect → normalize → classify → derive lists → roll up RAG → assemble JSON → validate against [the schema](../../shared/schemas/daily-scrum.schema.json) → render.
3. If schema validation fails, stop — render nothing.

## Examples
- [examples/daily-scrum.example.json](examples/daily-scrum.example.json) — validated intermediate model.
- [examples/chat-summary.example.md](examples/chat-summary.example.md) — rendered chat summary.
- [examples/raw-input.example.md](examples/raw-input.example.md) — illustrative raw Jira export notes.

> All data is illustrative fake data. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).
