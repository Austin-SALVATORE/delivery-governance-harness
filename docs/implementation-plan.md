# Implementation Plan — Delivery Governance Harness

> **Status:** Version 1 (foundational release)
> **Tagline:** *From delivery data to governed decisions.*

This document is the **single source of truth** for how Delivery Governance Harness
is built in its first version. It is intentionally written **before** any other file
so that every schema, template, and Skill stays consistent.

---

## 1. Goals of Version 1

Version 1 delivers a **practical, self-contained, dependency-free** framework that:

1. Codifies five recurring delivery activities as **AI-executable SOPs (Skills)**.
2. Produces **auditable, repeatable** outputs (HTML dashboards, Outlook emails,
   Confluence-ready markdown).
3. Stays **portable** — not coupled to any specific tool, LLM, or vendor.
4. Is **read-only by default** and never mutates source systems.
5. Uses **only fake, anonymized data** so the repository is safe to publish.

Explicitly **out of scope** for Version 1:

- No backend server.
- No React / Next.js / build tooling.
- No live API integrations (integration is described, not hard-coded).
- No autonomous agents — only deterministic Skills.

---

## 2. Design Contracts (the "shared conventions")

Every file in the repository MUST honor these contracts. They are the reason the
plan is written first.

### 2.1 Canonical fake data

| Concept            | Canonical fake values                                   |
|--------------------|---------------------------------------------------------|
| Application        | `ENTERPRISE_APP`                                         |
| Jira keys          | `APP-123`, `APP-456`, `APP-789`, `APP-1011`             |
| Release identifier | `R2026.06`                                               |
| Sprint identifier  | `Sprint 42`                                              |
| People             | `Alice` (Dev), `Bob` (QA), `Charlie` (Release Manager)  |
| Dates              | ISO `2026-06-XX` only                                    |

No real company names, repositories, URLs, incidents, or people are ever used.
See [safety-and-anonymization.md](./safety-and-anonymization.md).

### 2.2 Risk classification

A **single** RED / AMBER / GREEN model is defined in
[../knowledge/risk-classification.md](../knowledge/risk-classification.md) and
reused by every Skill. Skills never invent their own risk rules.

### 2.3 Intermediate JSON model

Every Skill follows the same pipeline:

```
Knowledge Sources ──▶ Collect ──▶ Normalize ──▶ Intermediate JSON ──▶ Render Output
                                                  (validated by schema)
```

The intermediate JSON is validated against a schema in `shared/schemas/` **before**
any human-facing output is rendered. This makes outputs deterministic and testable.

### 2.4 Output policy

Persistence and output types are governed centrally by
[output-policy.md](./output-policy.md). The rule of thumb:

> Only persist information that may still be valuable after 3 months.

---

## 3. Architecture layers

The framework separates concerns into independent layers so each can evolve alone:

| Layer       | Location              | Responsibility                                  |
|-------------|-----------------------|-------------------------------------------------|
| Process     | `skills/*/SKILL.md`   | Deterministic SOP steps                         |
| Knowledge   | `knowledge/`          | Governance rules, ceremonies, risk model        |
| Rules       | `knowledge/risk-classification.md` | Shared RED/AMBER/GREEN logic       |
| Schemas     | `shared/schemas/`     | Intermediate JSON contracts                     |
| Templates   | `shared/templates/`   | Reusable HTML / email / markdown output         |
| Examples    | `skills/*/examples/`  | Realistic fake inputs and outputs               |

See [architecture.md](./architecture.md) for the full picture.

---

## 4. Build order (execution sequence)

The repository is generated in this exact order to preserve consistency:

1. **Implementation plan** (this file) — locks the contracts.
2. **README** — top-level framing.
3. **Docs** — architecture, usage, output policy, authoring guide, safety.
4. **Knowledge** — governance, ceremonies, risk classification, MCP rules.
5. **Schemas** — intermediate JSON contracts.
6. **Templates** — CSS, HTML, email, markdown.
7. **Skills** — the five SOPs.
8. **Examples** — fake inputs and outputs per Skill.
9. **Scripts** — validation + OpenCode copy helper.
10. **Consistency review** — verify cross-references and shared data.
11. **Final summary**.

---

## 5. Skills delivered in Version 1

| Skill                   | Purpose                                | Persistence    | Outputs                              |
|-------------------------|----------------------------------------|----------------|--------------------------------------|
| `daily-scrum`           | Short-lived stand-up dashboard         | Transient      | HTML + chat summary                  |
| `release-readiness`     | Assess release readiness               | Release-level  | Dashboard + email + markdown         |
| `content-freeze`        | Prepare freeze meeting materials       | Release-level  | Freeze table + dashboard + email     |
| `sprint-planning`       | Prepare planning proposal              | Sprint-level   | Dashboard + optional summary         |
| `release-note-generator`| Generate release notes                 | Release-level  | Confluence markdown + email          |

---

## 6. Quality gates

Before Version 1 is considered complete:

- [ ] Every Skill references the shared risk model (no duplicated rules).
- [ ] Every example input validates against its schema (`scripts/validate-json-examples.js`).
- [ ] Every template is self-contained (inline CSS for emails, no external deps).
- [ ] Every output type matches [output-policy.md](./output-policy.md).
- [ ] No real data anywhere (`docs/safety-and-anonymization.md` checklist passes).
- [ ] All cross-document links resolve.

---

## 7. Future roadmap (beyond Version 1)

- Additional SOPs: CAB preparation, deployment readiness, incident & post-mortem support.
- Pluggable connectors via MCP for Azure DevOps, GitHub, GitLab, ServiceNow, SharePoint.
- Optional write-back mode (guarded, explicit opt-in) for Confluence publishing.
- Governance analytics across releases (trend dashboards).
- Signed, audit-grade output bundles for regulated environments.
