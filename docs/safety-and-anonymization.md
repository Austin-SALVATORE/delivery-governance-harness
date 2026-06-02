# Safety & Anonymization Policy

> **Tagline:** *From delivery data to governed decisions.*
>
> This document defines the **safety and anonymization rules** every file in the repository must follow.
> It is referenced from [implementation-plan.md](./implementation-plan.md),
> [output-policy.md](./output-policy.md), [skill-authoring-guide.md](./skill-authoring-guide.md), and
> every `skills/*/SKILL.md`.

> **All examples in this repository are illustrative and contain only fabricated data.** Nothing here
> describes, or is derived from, any real organization, system, person, or event.

---

## 1. The "NEVER include" list

The repository is public-safe. The following MUST NEVER appear anywhere in the codebase — not in docs,
not in Skills, not in schemas, not in examples, not in comments, not in commit messages:

- ❌ **Real company / organization names**
- ❌ **Real Jira keys / project keys** (use the canonical fakes below)
- ❌ **Real release names / version identifiers**
- ❌ **Real Confluence pages / space keys / page IDs**
- ❌ **Real URLs** (internal or external links to live systems)
- ❌ **Real repositories** (Bitbucket / GitHub / GitLab names or clone URLs)
- ❌ **Real people's names** (employees, customers, contractors, vendors)
- ❌ **Real architecture diagrams** (system topologies, network maps, infra layouts)
- ❌ **Real incidents** (outage details, post-mortems, incident IDs, timelines)
- ❌ **Real production information** (hostnames, IPs, environment names, credentials, data samples)

If you are unsure whether something is real, treat it as real and **do not include it**.

---

## 2. Approved fake-data substitution table

Use **only** these canonical values. Reusing the same fakes everywhere keeps examples consistent and
schema-valid across all Skills.

| Concept              | Approved fake value(s)                                       | Notes                                  |
|----------------------|-------------------------------------------------------------|----------------------------------------|
| Application          | `ENTERPRISE_APP`                                            | The one and only sample application.   |
| Jira keys            | `APP-123`, `APP-456`, `APP-789`, `APP-1011`                 | Use these keys; do not invent real-looking ones. |
| Release identifier   | `R2026.06`                                                  | The sample release.                    |
| Sprint identifier    | `Sprint 42`                                                 | The sample sprint.                     |
| Person — Developer   | `Alice`                                                     | Dev role.                              |
| Person — QA          | `Bob`                                                       | QA role.                               |
| Person — Release Mgr | `Charlie`                                                   | Release Manager role.                  |
| Dates                | ISO `2026-06-XX` (e.g. `2026-06-02`)                        | June 2026 only; ISO format only.       |

If a new concept needs a fake value not listed here, add it to this table first (so it becomes
canonical), then use it — never improvise inconsistent placeholders.

---

## 3. Read-only by default & write-back opt-in

The framework treats source systems as **authoritative and untouchable**.

- **Default posture:** every Skill is **read-only**. It may read Jira, Confluence, Bitbucket (or their
  equivalents) but MUST NOT create, edit, transition, comment on, or delete anything.
- **Outputs are local artifacts** (HTML / email / markdown) that a human reviews and chooses to send or
  publish. The Skill itself does not push to source systems.
- **Write-back is explicit opt-in only.** Any mode that mutates a source system (e.g. publishing a
  release note to Confluence) MUST be:
  1. **off by default**,
  2. **explicitly enabled** by configuration,
  3. **documented** in the Skill's `SKILL.md` guardrails section, and
  4. **scoped narrowly** to the single intended action.

  No Skill may silently gain write access. See
  [architecture.md §6](./architecture.md#6-read-only-by-default).

---

## 4. Secret management

- **Never hardcode secrets** — no API keys, tokens, passwords, connection strings, or credentials in any
  file, example, or commit message.
- **Use environment variables or a secret manager** for any credential a real deployment would need.
- **Validate required secrets at startup** and fail fast with a clear message if one is missing — never
  embed a fallback secret in code.
- **Rotate any secret** that may have been exposed, and scrub it from history.
- Because the repository ships **only fake data and no live integrations**, there should be **no secrets
  to commit** in the first place. If you find yourself needing one, stop — you are about to leak
  something.

---

## 5. Reviewer checklist

Run this checklist **before committing or publishing** anything. All boxes must be checked.

- [ ] **No real data.** No real company, people, Jira keys, releases, Confluence pages, URLs,
      repositories, diagrams, incidents, or production info (§1).
- [ ] **Canonical fakes only.** Every placeholder matches the substitution table (§2):
      `ENTERPRISE_APP`, `APP-123/456/789/1011`, `R2026.06`, `Sprint 42`, `Alice`/`Bob`/`Charlie`,
      dates `2026-06-XX`.
- [ ] **No secrets.** No hardcoded keys, tokens, passwords, or credentials anywhere, including commit
      messages (§4).
- [ ] **Read-only respected.** No unintended write-back; any write mode is explicit opt-in and documented
      (§3).
- [ ] **Schema validation passes.** `node scripts/validate-json-examples.js` succeeds for all examples.
- [ ] **All cross-document links resolve.** Relative links to docs, schemas, templates, and the risk
      model are valid.
- [ ] **Output policy honored.** Persistence and output types match
      [output-policy.md](./output-policy.md).

If any box cannot be checked, **do not commit**. Fix it first.

---

## 6. Where to go next

- Persistence and output rules: [output-policy.md](./output-policy.md)
- Authoring a compliant Skill: [skill-authoring-guide.md](./skill-authoring-guide.md)
- Why read-only and determinism matter: [architecture.md](./architecture.md)
- Build contracts and canonical data: [implementation-plan.md](./implementation-plan.md)
- Shared risk model: [../knowledge/risk-classification.md](../knowledge/risk-classification.md)
