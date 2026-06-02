# Using Delivery Governance Harness with OpenCode

> **Tagline:** *From delivery data to governed decisions.*
>
> This is a practical guide to running the harness inside **OpenCode** with **self-hosted LLMs** and
> **MCP-connected tools**. It complements the [architecture document](./architecture.md) and the
> [implementation plan](./implementation-plan.md).
>
> **Important:** OpenCode + MCP is **one supported integration, not a hard dependency.** The same
> Skills run unchanged against Azure DevOps, GitHub, GitLab, ServiceNow, SharePoint, internal KBs, or
> any future MCP system. Nothing in a `SKILL.md` is coupled to a specific vendor.

---

## 1. Mental model

A Skill is a **deterministic SOP** stored as `skills/<name>/SKILL.md`. To use it you:

1. Make the Skill files available to OpenCode (copy them into a workspace).
2. Wire **read-only** MCP tools for your delivery data (Jira, Confluence, Bitbucket, or equivalents).
3. Invoke the Skill by name and let the model **follow** the steps in `SKILL.md`.

The model does not decide *what* to do — it executes a fixed procedure, validates an intermediate JSON
against a [schema](../shared/schemas/), and renders the output. See
[How a Skill executes](./architecture.md#5-how-a-skill-executes-step-by-step).

---

## 2. How Skills are discovered and invoked

OpenCode discovers Skills from the files present in its workspace. Once copied in, a Skill is invoked
by referencing it by name and pointing it at the in-scope sprint or release.

A generic invocation looks like this (all values are canonical **fake** data):

```
Run the daily-scrum Skill.
Application: ENTERPRISE_APP
Sprint: Sprint 42
Release: R2026.06
Sources: jira, bitbucket
Mode: read-only
Follow every step in skills/daily-scrum/SKILL.md exactly. Validate the intermediate
JSON against shared/schemas/daily-scrum.schema.json before rendering any output.
```

The two instructions in the last sentence are not optional decoration — they are how you keep a
weaker self-hosted model on the deterministic path (see [§7](#7-self-hosted-models-need-explicit-steps)).

---

## 3. Wiring MCP tools (read-only)

The harness only needs **read** access. Configure each MCP server with read-only scopes so the
framework cannot mutate source systems even by mistake — this enforces the
[read-only-by-default principle](./architecture.md#6-read-only-by-default) at the connection level.

Conceptual MCP configuration (illustrative — adapt to your OpenCode MCP setup):

```jsonc
{
  "mcpServers": {
    "jira": {
      "command": "mcp-jira",
      "env": {
        "JIRA_BASE_URL": "https://jira.example.invalid",   // fake / placeholder
        "JIRA_MODE": "read-only"                            // search + read issues only
      }
    },
    "confluence": {
      "command": "mcp-confluence",
      "env": {
        "CONFLUENCE_BASE_URL": "https://wiki.example.invalid",
        "CONFLUENCE_MODE": "read-only"                      // read pages only
      }
    },
    "bitbucket": {
      "command": "mcp-bitbucket",
      "env": {
        "BITBUCKET_BASE_URL": "https://git.example.invalid",
        "BITBUCKET_MODE": "read-only"                       // read PRs / commits only
      }
    }
  }
}
```

Guidelines:

- Grant **only** the read scopes a Skill actually uses (issue search/read, page read, PR read).
- Do **not** grant transition, comment, edit, or delete scopes in Version 1.
- Keep credentials in environment variables or a secret manager — never in `SKILL.md`, examples, or
  committed config. (No real URLs, tokens, or hostnames belong in this repository.)

Only the **Collect** step of a Skill touches these tools. Everything downstream operates on canonical
shapes, which is what makes the framework portable — see
[Tool abstraction](./architecture.md#71-tool-abstraction).

---

## 4. Staying portable to other MCP systems

To target a different backend, you change **only** the Collect step's data source — the schema,
templates, risk rules, and rendering are untouched:

| Your stack          | Replace the Collect source with…              | Everything else |
|---------------------|-----------------------------------------------|-----------------|
| Azure DevOps        | Azure DevOps MCP (work items, PRs)            | unchanged       |
| GitHub              | GitHub MCP (issues, PRs)                      | unchanged       |
| GitLab              | GitLab MCP (issues, merge requests)           | unchanged       |
| ServiceNow          | ServiceNow MCP (changes, incidents)           | unchanged       |
| SharePoint / KBs    | SharePoint / KB MCP (pages)                   | unchanged       |

The contract a connector must satisfy is simply: *emit data that Normalize can map into the canonical
item shape.* If it does that, the intermediate JSON still validates and the same outputs render.

---

## 5. Copying Skills into an OpenCode workspace

Use the provided helper to copy the Skills (and the shared knowledge, schemas, and templates they
depend on) into an OpenCode workspace:

```bash
# See scripts/copy-to-opencode.example.sh for the reference implementation.
./scripts/copy-to-opencode.example.sh /path/to/your/opencode-workspace
```

The script is an **example** — review it before running. It copies `skills/`, `knowledge/`,
`shared/schemas/`, and `shared/templates/` so each Skill can resolve its relative references (the
shared risk model, its schema, and its templates) inside the workspace.

After copying, confirm the examples still validate:

```bash
node scripts/validate-json-examples.js
```

---

## 6. Invocation examples for the five Skills

All examples use **canonical fake data** (`ENTERPRISE_APP`, `APP-123`/`APP-456`/`APP-789`/`APP-1011`,
`R2026.06`, `Sprint 42`, `Alice`/`Bob`/`Charlie`, dates `2026-06-XX`). Every prompt instructs the
model to follow the SOP and validate against the schema before rendering.

### 6.1 `daily-scrum` — transient stand-up dashboard

```
Run the daily-scrum Skill for ENTERPRISE_APP, Sprint 42, release R2026.06.
Sources: jira, bitbucket. Mode: read-only.
Steps: skills/daily-scrum/SKILL.md
Validate against: shared/schemas/daily-scrum.schema.json
Output: HTML dashboard + a short chat summary. Do not persist (transient).
```

### 6.2 `sprint-planning` — planning proposal

```
Run the sprint-planning Skill for ENTERPRISE_APP, upcoming Sprint 42, release R2026.06.
Sources: jira. Mode: read-only.
Steps: skills/sprint-planning/SKILL.md
Validate against: shared/schemas/sprint-planning.schema.json
Output: HTML dashboard (+ optional summary). Persistence: sprint-level.
```

### 6.3 `release-readiness` — release assessment

```
Run the release-readiness Skill for ENTERPRISE_APP, release R2026.06.
Sources: jira, confluence, bitbucket. Mode: read-only.
Steps: skills/release-readiness/SKILL.md
Validate against: shared/schemas/release-readiness.schema.json
Output: HTML dashboard + Outlook email (validate email vs shared/schemas/outlook-email.schema.json)
+ Confluence-ready markdown. Persistence: release-level.
Use the shared risk model in knowledge/risk-classification.md — do not invent risk rules.
```

### 6.4 `content-freeze` — freeze meeting materials

```
Run the content-freeze Skill for ENTERPRISE_APP, release R2026.06.
Sources: jira, bitbucket. Mode: read-only.
Steps: skills/content-freeze/SKILL.md
Validate against: shared/schemas/content-freeze.schema.json
Output: freeze table + dashboard + Outlook email
(validate email vs shared/schemas/outlook-email.schema.json). Persistence: release-level.
Map each status to its default Required Action from knowledge/risk-classification.md (section 6).
```

### 6.5 `release-note-generator` — release notes

```
Run the release-note-generator Skill for ENTERPRISE_APP, release R2026.06.
Include APP-123, APP-456, APP-789, APP-1011.
Sources: jira, confluence. Mode: read-only.
Steps: skills/release-note-generator/SKILL.md
Output: Confluence-ready markdown + Outlook email
(validate email vs shared/schemas/outlook-email.schema.json). Persistence: release-level.
```

---

## 7. Self-hosted models need explicit steps

Self-hosted LLMs may be weaker than frontier models, so the harness leans on **explicit structure**
rather than model judgment. When invoking a Skill on a self-hosted model:

- **Always point the model at `SKILL.md`** and instruct it to follow every numbered step in order.
- **Always require schema validation** of the intermediate JSON *before* rendering — this is the guard
  rail that catches a model that drifted.
- **Do not ask the model to improvise** the procedure, risk rules, or output structure. Those are
  fixed in `knowledge/`, `shared/schemas/`, and `shared/templates/`.
- Keep prompts close to the examples in [§6](#6-invocation-examples-for-the-five-skills); the explicit
  "Steps / Validate / Output / Persistence" framing is what makes weak-model runs reliable.

This is the practical expression of the framework's
[deterministic-SOP philosophy](./architecture.md#3-the-deterministic-sop-philosophy): the model
*follows* governance, it does not *decide* it.

---

## 8. Reminders

- **Read-only by default.** Version 1 never writes back to source systems. Guarded write-back is a
  [roadmap](../README.md#future-roadmap) item, explicit opt-in only.
- **Fake data only.** Never paste real tickets, names, URLs, or incidents into prompts or examples.
  See [safety-and-anonymization.md](./safety-and-anonymization.md).
- **One integration among many.** If you are not on OpenCode/Jira, swap the Collect connector and keep
  everything else — see [§4](#4-staying-portable-to-other-mcp-systems).
