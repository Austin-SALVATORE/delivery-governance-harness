# MCP Tool Usage Rules (Knowledge)

> **Purpose:** define **how Skills read from enterprise systems** through tools — most
> commonly **MCP (Model Context Protocol)** tools — in a way that is **read-only by
> default**, **portable across backends**, and **safe**.
>
> MCP is **one integration path, not a hard dependency.** The same rules apply to any tool
> layer (a CLI, a REST wrapper, a fixture file). What matters is the **capability** a tool
> provides, never the vendor that provides it.

This file governs the **Collect** step of the pipeline only — the single place that knows
about a specific tool (see
[architecture §4 / §7.1](../docs/architecture.md#4-the-intermediate-json-pattern)).
Everything after Normalize is tool-agnostic. All degraded-evidence cases map to the shared
[risk model](./risk-classification.md).

All examples use canonical fake data: application `ENTERPRISE_APP`, release `R2026.06`,
`Sprint 42`, tickets `APP-123` … `APP-1011`.

---

## 1. Read-only by default (mandate)

**A Skill must only read from source systems unless a write is explicitly enabled.**

Why this is the default, not a preference:

- **Safety near a release pipeline.** A governance tool that can transition tickets, merge
  PRs, or edit Confluence can cause an outage by accident. The default posture removes that
  entire class of risk.
- **Auditability.** A read-only run has no side effects to reconstruct or reverse. "What did
  the Skill change?" always has the answer: *nothing*.
- **Determinism.** Reading the same source twice yields the same snapshot; writing
  introduces state that breaks repeatability.

Concretely, by default a Skill may **search / query / fetch / list / get status** and may
**not** create, update, transition, comment, merge, or delete anything.

---

## 2. Explicit opt-in before any write

A write capability (e.g. publishing a release note to Confluence) is **out of scope by
default** and must be **explicitly enabled** before use. The bar for enabling a write:

1. The write capability is named and scoped (e.g. "create one Confluence page under space
   `X`") — never "general write access".
2. A human owner (e.g. `Charlie`) approves the specific action.
3. Least-privilege credentials are used (see §6) — a write token is separate from the
   read token and is not present during normal read-only runs.
4. The action is logged with inputs and result for audit.

If write is not explicitly enabled, the Skill behaves as if no write tool exists, even if
one is technically available in the environment.

---

## 3. Capability-based abstraction (portability)

Skills are written against **generic capabilities**, never vendor tool names. A Skill says
"search tickets in scope", not "call the Jira tool". The Collect step binds the generic
capability to whatever backend is configured — Jira today, Azure DevOps tomorrow — and the
rest of the pipeline never changes.

```
                     ┌────────── generic capability requested by the Skill ──────────┐
                     │  search_tickets · fetch_page · list_pull_requests · get_status │
                     └───────────────────────────────┬───────────────────────────────┘
                                                      │  bound at Collect time
        ┌─────────────────────────────────────────────┼─────────────────────────────────────────────┐
        ▼                         ▼                     ▼                      ▼                        ▼
   Jira / Conf /            Azure DevOps           GitHub /              ServiceNow /            Fixture files
   Bitbucket (MCP)          (Boards/Repos)         GitLab (Issues/MRs)   SharePoint (KBs)        (examples / tests)
```

**Rule:** a Skill that runs against Jira must run **unchanged** against Azure DevOps or
GitHub, provided the configured tools satisfy the same capabilities. If a Skill references
a vendor-specific field or tool name outside Collect, that is a portability bug.

### 3.1 Recommended tool capabilities

A backend is "supported" when it can provide these read capabilities:

| Capability             | What it returns                                                        |
|------------------------|-----------------------------------------------------------------------|
| `search_tickets`       | Query/issue search by sprint, release, status, assignee, label.       |
| `get_ticket`           | A single ticket's fields (status, assignee, priority, links, dates).  |
| `fetch_page`           | A wiki/knowledge page's content (e.g. a rollback plan page).          |
| `list_pull_requests`   | PRs/MRs for a repo, with state (open/merged) and target branch.       |
| `get_pr_status`        | A single PR's review/merge status and checks.                         |
| `get_commit_status`    | Build/check status for a commit (CI pass/fail/pending).               |

A backend missing a capability does not break the framework — the corresponding evidence is
marked **missing** and handled per §5.

---

## 4. Capability-abstraction table

The generic capability is the contract. The columns are **examples** of tools that satisfy
it on different backends — none is required; any tool meeting the capability works.

| Generic capability     | Example: Jira / Confluence / Bitbucket | Example alternative (Azure DevOps / GitHub / ServiceNow)          |
|------------------------|----------------------------------------|------------------------------------------------------------------|
| `search_tickets`       | Jira issue search (JQL)                 | Azure DevOps Work Item Query (WIQL) · GitHub Issues search · ServiceNow table query |
| `get_ticket`           | Jira get issue                          | Azure DevOps get work item · GitHub get issue · ServiceNow get record |
| `fetch_page`           | Confluence get page                     | SharePoint get page · GitHub wiki/markdown fetch · ServiceNow KB article |
| `list_pull_requests`   | Bitbucket list PRs                      | Azure DevOps Repos list PRs · GitHub list pull requests · GitLab list MRs |
| `get_pr_status`        | Bitbucket get PR                        | Azure DevOps get PR · GitHub get pull request · GitLab get MR    |
| `get_commit_status`    | Bitbucket build status                  | Azure Pipelines status · GitHub Checks/commit status · GitLab pipeline status |

> Reading these as **examples** is the whole point: the framework targets the *left column
> capability*, and the right column shows the same capability is satisfiable elsewhere. MCP
> is simply a convenient transport for any of these — not a requirement.

---

## 5. Error handling when a source is unavailable

A source can be down, slow, rate-limited, or lack a capability. The framework **degrades
gracefully** — it never fabricates data and never silently drops a check.

**Rules:**

1. **Never fail silently.** A failed or unavailable read is recorded explicitly.
2. **Never invent evidence.** If `get_pr_status` cannot be reached, the Skill does not
   assume the PR is merged.
3. **Missing evidence → AMBER, by the shared risk model.** When a governance criterion
   cannot be evaluated because its evidence is missing, the item is treated as **at-risk**:
   it is marked [AMBER](./risk-classification.md#3-amber-rules) with the reason recorded —
   it is **not** GREEN.
4. **Known-bad evidence keeps its true colour.** Missing evidence is AMBER; *confirmed*
   bad evidence (e.g. SIT failed) stays [RED](./risk-classification.md#2-red-rules) — a
   source outage never downgrades a real RED.
5. **Continue the run.** One unavailable source does not abort the whole assessment; other
   items are still collected and classified, and the roll-up reports the degraded state.

Example evidence-status note inside intermediate JSON (fake data):

```json
{
  "key": "APP-456",
  "summary": "Add retry to payment webhook",
  "risk": "amber",
  "evidence": {
    "prStatus": { "available": false, "reason": "bitbucket source unavailable" }
  }
}
```

Here `APP-456` is AMBER **because** its PR status could not be read — the report stays
explainable and the gap is visible to `Charlie`, not hidden.

---

## 6. Rate-limit, least-privilege, and credential guidance

| Concern         | Rule                                                                                          |
|-----------------|-----------------------------------------------------------------------------------------------|
| **Credentials** | Read credentials from **environment variables** or a secret manager. **Never hardcode** secrets in `SKILL.md`, schemas, examples, or scripts. |
| **Least privilege** | Use **read-only** tokens for read-only runs. A write token is separate, used only when a write is explicitly enabled (§2), and absent otherwise. |
| **Scope**       | Grant the narrowest scope that satisfies the needed capabilities (e.g. read issues + read repos), nothing broader. |
| **Rate limits** | Respect backend rate limits: batch/scope queries to the in-scope sprint/release, avoid per-item fan-out when a single search suffices, and back off on `429`. |
| **Secret hygiene** | Validate required secrets are present at startup; fail with a clear message if missing. Never log secret values; redact tokens in error output. |
| **Fixtures**    | Examples and tests use **fake data fixtures**, never live credentials — see [safety-and-anonymization.md](../docs/safety-and-anonymization.md). |

---

## 7. MCP is one path, not the only path

The framework's contract is the **capability**, satisfied through whatever transport is
configured:

- **MCP tools** — the convenient default for connecting Skills to enterprise systems.
- **Direct API wrappers / CLIs** — equally valid if they expose the same capabilities.
- **Fixture files** — used in examples and tests, satisfying the capabilities with canned
  fake data so the pipeline can be validated offline.

Because Collect is the only tool-aware step, swapping MCP for any of these changes nothing
downstream: Normalize, Classify, Intermediate JSON, and Render all stay identical (see
[architecture §7.1](../docs/architecture.md#71-tool-abstraction)). **No Skill may treat MCP
as a hard dependency.**

---

## 8. Related documents

- Shared risk model (AMBER for missing evidence): [risk-classification.md](./risk-classification.md)
- Architecture, Collect step, portability: [../docs/architecture.md](../docs/architecture.md)
- Release gates that consume this evidence: [release-governance.md](./release-governance.md)
- Ceremonies that consume this evidence: [agile-ceremonies.md](./agile-ceremonies.md)
