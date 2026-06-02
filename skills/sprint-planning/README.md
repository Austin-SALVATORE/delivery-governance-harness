# Sprint Planning Skill

**What:** A deterministic, read-only SOP that turns the backlog and team velocity into a sprint-planning proposal — a capacity summary, candidate scope, dependencies, risks, and suggested assignments — rendered as an interactive HTML dashboard plus an optional summary.

**Why / when to use:** Run it during sprint planning for `Sprint 42` to decide what the team can realistically commit to. It sums each member's available points into a capacity ceiling, selects backlog candidates that fit in priority order, and flags dependencies and risks against the shared risk model so the commitment is defensible.

## Inputs
- **Jira (required):** backlog candidates (key, summary, points, priority, dependencies) **and** per-member available points (velocity/capacity).
- **Confluence (optional):** sprint goal and leave/capacity register.

## Outputs
- **Interactive HTML dashboard** — [../../shared/templates/html/sprint-planning-dashboard.html](../../shared/templates/html/sprint-planning-dashboard.html): capacity (total vs committed), candidate scope, suggested assignees, dependencies, risk panel.
- **Optional planning summary** — a short roll-up for chat/email.

## Persistence
**Sprint-level.** Local dashboard; optional summary shared in chat/email. No durable Confluence write by default — a planning proposal is superseded once the sprint starts. Read-only — committing scope into Jira is a human action.

## How to run
1. Confirm preconditions: `Sprint 42` defined (name/start/end); estimated backlog exists; per-member availability known; Jira reachable read-only.
2. Follow the numbered procedure in [SKILL.md](./SKILL.md): load risk model → collect → compute capacity (Σ availablePoints) → normalize candidates → select scope ≤ capacity → flag dependencies → classify risks → suggest assignment → assemble JSON → validate against [the schema](../../shared/schemas/sprint-planning.schema.json) → render.
3. If schema validation fails, stop — render nothing.

## Capacity & selection model (summary)
- `totalPoints` = sum of every member's `availablePoints` (the ceiling).
- Candidates are added in priority/readiness order while the running point total stays **≤** the ceiling; non-fitting items are skipped, not split.
- `committedPoints` = sum of selected candidates' points (`≤ totalPoints`); over-commitment surfaces as a RED risk.
- Dependencies and risks are classified `red|amber|green` per [knowledge/risk-classification.md](../../knowledge/risk-classification.md).

## Examples
- [examples/sprint-planning.example.json](examples/sprint-planning.example.json) — validated planning model.
- [examples/planning-summary.example.md](examples/planning-summary.example.md) — rendered planning summary.

> All data is illustrative fake data. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).
