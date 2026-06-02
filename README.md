# Delivery Governance Harness

> **From delivery data to governed decisions.**

`Status: Version 1` · `License: MIT` · `Architecture: Deterministic Skills` · `Data: Fake / Anonymized only` · `Dependencies: None`

**Delivery Governance Harness** is an enterprise, open-source framework that turns raw delivery
data — Jira tickets, pull requests, test results, sign-offs — into **governed, auditable decisions**.
It does this through a small set of **deterministic, AI-executable SOPs (Skills)** rather than
autonomous agents, so every output is repeatable, explainable, and safe to run against production
governance processes. The framework is deliberately **portable**: it is designed for OpenCode,
self-hosted LLMs, and MCP-connected tools, but is **not coupled** to any of them.

---

## Vision

Delivery governance today is mostly tribal knowledge. The same questions get asked every sprint and
every release — *Are we ready? What is blocked? What changed? Who owns this?* — and they are answered
inconsistently, by hand, under time pressure.

The vision of Delivery Governance Harness is to make those answers **standardized, deterministic, and
auditable**. A "RED" item in a Daily Scrum dashboard must mean exactly the same thing as a "RED" item
in a Release Readiness assessment. The same delivery data, run through the same SOP, must always
produce the same governed decision — whether it is executed by a frontier model, a self-hosted model,
or reviewed by a human.

---

## Project Description

The harness codifies recurring delivery activities as **Skills**: structured, step-by-step SOPs that
an AI assistant (or a human) can execute identically every time. Each Skill reads delivery data,
normalizes it, validates it against a shared JSON schema, and renders human-facing outputs such as
HTML dashboards, Outlook emails, and Confluence-ready markdown.

Version 1 is **practical, self-contained, and dependency-free**:

- No backend server, no React/Next.js, no build tooling.
- No live API calls are hard-coded — integration is **described**, not embedded.
- **Read-only by default**; the framework never mutates Jira, Confluence, or Bitbucket unless a
  guarded write-back mode is explicitly enabled (a future-roadmap item).
- **Only fake, anonymized data** is used anywhere in the repository, so it is safe to publish.

---

## Architecture Philosophy: Deterministic Skills Over Agents

The harness intentionally favors **deterministic Skills over autonomous agents**.

An autonomous agent decides *what* to do at runtime; that flexibility is exactly wrong for governance,
where the *what* and the *order* must be fixed, reviewable, and reproducible. A Skill, by contrast, is
an **AI-executable SOP**: an explicit, ordered set of instructions with a defined input contract and a
defined output contract.

| Property        | Autonomous agent          | Deterministic Skill (this framework)        |
|-----------------|---------------------------|---------------------------------------------|
| Behavior        | Emergent, run-to-run drift| Fixed, repeatable                           |
| Auditability    | Hard to reconstruct       | Every step is written down in `SKILL.md`    |
| Safety          | May take unplanned actions| Read-only by default; no hidden side effects|
| Weak-LLM fit    | Needs strong reasoning    | Works on self-hosted models via explicit steps |
| Governance fit  | Poor                      | Designed for it                             |

Because self-hosted LLMs may be weaker than frontier models, every `SKILL.md` is written to be
**explicit and highly structured** — leaving as little to model "judgment" as possible.

See [docs/architecture.md](docs/architecture.md) for the full rationale.

---

## Core Principles

1. **Standardization** — one shared risk model, one intermediate-JSON pattern, one set of templates.
   Skills never invent their own rules. A status means the same thing everywhere.
2. **Governance** — outputs are auditable and traceable from source data to decision. The
   [risk-classification rules](knowledge/risk-classification.md) are the single source of truth for
   RED / AMBER / GREEN.
3. **Operational Excellence** — read-only by default, deterministic outputs, schema-validated
   intermediate state, and an output policy that persists only what stays valuable.

---

## Core Capabilities

| Capability                          | Status in V1        | Delivered by                         |
|-------------------------------------|---------------------|--------------------------------------|
| Daily Scrum Preparation             | ✅ Shipped          | `daily-scrum`                        |
| Sprint Planning Assistance          | ✅ Shipped          | `sprint-planning`                    |
| Release Readiness Assessment        | ✅ Shipped          | `release-readiness`                  |
| Content Freeze Validation           | ✅ Shipped          | `content-freeze`                     |
| Release Note Generation             | ✅ Shipped          | `release-note-generator`             |
| Delivery Risk Analysis              | ✅ Shipped (shared) | shared risk model, used by all Skills|
| CAB and Change Preparation          | 🔜 Roadmap          | future Skill                         |
| Deployment Readiness Review         | 🔜 Roadmap          | future Skill                         |
| Incident Review Support             | 🔜 Roadmap          | future Skill                         |
| Post-Mortem Support                 | 🔜 Roadmap          | future Skill                         |
| Executive Communication Generation  | ◐ Partial           | email/summary outputs of V1 Skills   |
| Stakeholder Reporting               | ◐ Partial           | dashboard/markdown outputs of V1 Skills |

---

## Repository Structure

```
delivery-governance-harness/
├── README.md                         # This file
├── .gitignore
├── docs/
│   ├── implementation-plan.md        # Single source of truth for V1 build
│   ├── architecture.md               # Deep architecture document
│   ├── usage-with-opencode.md        # OpenCode + self-hosted LLM + MCP guide
│   ├── output-policy.md              # What gets persisted vs. stays transient
│   ├── skill-authoring-guide.md      # How to write a new Skill
│   └── safety-and-anonymization.md   # Fake-data rules + checklist
├── knowledge/
│   └── risk-classification.md        # Shared RED / AMBER / GREEN rules
├── shared/
│   ├── schemas/                      # Intermediate JSON contracts (one per Skill + email)
│   │   ├── daily-scrum.schema.json
│   │   ├── release-readiness.schema.json
│   │   ├── content-freeze.schema.json
│   │   ├── sprint-planning.schema.json
│   │   └── outlook-email.schema.json
│   └── templates/
│       ├── css/                      # Shared, inlinable styles
│       ├── html/                     # Dashboard templates
│       ├── email/                    # Outlook-safe email templates (inline CSS)
│       └── markdown/                 # Confluence-ready markdown templates
├── skills/
│   ├── daily-scrum/
│   │   ├── SKILL.md                  # The deterministic SOP
│   │   ├── README.md                 # Skill-specific overview
│   │   └── examples/                 # Fake input + rendered output
│   ├── release-readiness/{SKILL.md,README.md,examples/}
│   ├── content-freeze/{SKILL.md,README.md,examples/}
│   ├── sprint-planning/{SKILL.md,README.md,examples/}
│   └── release-note-generator/{SKILL.md,README.md,examples/}
└── scripts/
    ├── validate-json-examples.js      # Validates every example against its schema
    └── copy-to-opencode.example.sh    # Copies Skills into an OpenCode workspace
```

---

## Skill Architecture

Every Skill is composed of the same building blocks, separated by concern so each can evolve
independently:

| Component       | Location                              | Responsibility                                 |
|-----------------|---------------------------------------|------------------------------------------------|
| **SKILL.md**    | `skills/<name>/SKILL.md`              | The deterministic SOP: ordered, explicit steps |
| **Knowledge**   | `knowledge/`                          | Governance rules, ceremonies, definitions      |
| **Rules**       | `knowledge/risk-classification.md`    | Shared RED/AMBER/GREEN logic (reused, not copied) |
| **Schemas**     | `shared/schemas/`                     | Intermediate JSON contracts that gate rendering |
| **Templates**   | `shared/templates/`                   | Reusable HTML / email / markdown output         |
| **Examples**    | `skills/<name>/examples/`             | Realistic fake inputs and rendered outputs      |

Every Skill follows the **same pipeline**:

```
Knowledge Sources ──▶ Collect ──▶ Normalize ──▶ Intermediate JSON ──▶ Render Output
                                                  (validated by schema)
```

The intermediate JSON is validated against a schema in `shared/schemas/` **before** any human-facing
output is produced. This is what makes outputs deterministic and testable: the same validated JSON
always renders the same dashboard, email, or markdown.

---

## Output Types

| Output type           | Used by                                            | Persistence    |
|-----------------------|----------------------------------------------------|----------------|
| **HTML dashboards**   | `daily-scrum`, `sprint-planning`, `release-readiness`, `content-freeze` | Mixed (see policy) |
| **Outlook emails**    | `release-readiness`, `content-freeze`, `release-note-generator` | Release-level |
| **Confluence markdown** | `release-readiness`, `release-note-generator`    | Release-level  |
| **Executive summaries** | email/summary variants of release-level Skills   | Release-level  |
| **Operational reports** | dashboards and freeze tables for working sessions | Mixed          |

Persistence is governed centrally by [docs/output-policy.md](docs/output-policy.md). The rule of thumb:

> Only persist information that may still be valuable after 3 months.

A Daily Scrum dashboard is **transient** (it has no value after the day); a Release Note is
**release-level** and worth keeping.

---

## OpenCode Integration

The harness is designed to run cleanly inside **OpenCode** with self-hosted LLMs and MCP-connected
tools (Jira, Confluence, Bitbucket — read-only). Skills are copied into an OpenCode workspace and
invoked by name; the model then follows the explicit steps in `SKILL.md`.

This is **one integration, not a hard dependency** — the same Skills run against Azure DevOps, GitHub,
GitLab, ServiceNow, SharePoint, internal KBs, or future MCP systems with no change to the SOP.

See [docs/usage-with-opencode.md](docs/usage-with-opencode.md) for invocation examples and MCP wiring.

---

## Development Workflow

New Skills are authored against the locked contracts in
[docs/implementation-plan.md](docs/implementation-plan.md) and the
[skill-authoring guide](docs/skill-authoring-guide.md). The short version:

1. Reuse the shared [risk model](knowledge/risk-classification.md) — never duplicate rules.
2. Define (or reuse) an intermediate JSON **schema** in `shared/schemas/`.
3. Write an explicit, step-by-step `SKILL.md`.
4. Add fake-data **examples** and validate them with `scripts/validate-json-examples.js`.
5. Reuse shared **templates** for output.

---

## Safety Rules

- **Only fake, anonymized data** appears anywhere in this repository. Canonical fake values:
  Application `ENTERPRISE_APP`; Jira keys `APP-123` / `APP-456` / `APP-789` / `APP-1011`;
  Release `R2026.06`; Sprint `Sprint 42`; People `Alice` (Dev), `Bob` (QA), `Charlie` (Release Manager);
  dates in ISO `2026-06-XX` form. No real company names, repositories, URLs, people, or incidents — ever.
- **Read-only by default.** Skills do not mutate source systems.
- The full policy and pre-publish checklist live in
  [docs/safety-and-anonymization.md](docs/safety-and-anonymization.md).

---

## Future Roadmap

- **CAB and Change Preparation** Skill.
- **Deployment Readiness Review** Skill.
- **Incident Review** and **Post-Mortem Support** Skills.
- **MCP connectors** for Azure DevOps, GitHub, GitLab, ServiceNow, and SharePoint.
- **Guarded write-back** mode (explicit opt-in) for publishing to Confluence.
- Cross-release **governance analytics** and trend dashboards.
- Signed, **audit-grade output bundles** for regulated environments.

---

## Version 1 Scope

Version 1 is the **foundational release**: five deterministic Skills, a shared risk model, a
schema-validated intermediate-JSON pipeline, reusable templates, and fake-data examples — with **no
backend, no live integrations, and no autonomous agents**. Everything else is roadmap.

## License

MIT © Delivery Governance Harness contributors. See `LICENSE` (MIT placeholder) for details.
