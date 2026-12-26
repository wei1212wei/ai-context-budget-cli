# ai-context-budget-cli (Zero-Dependency Node.js 18+, MIT)

[![CI](https://github.com/wei1212wei/ai-context-budget-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/wei1212wei/ai-context-budget-cli/actions/workflows/ci.yml)

Audit any repository's **LLM token footprint**, **AI agent rule bloat** (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/*.mdc`, `.claude/skills/*/SKILL.md`), **2026 API input cost**, and **accidental secret leaks** right in your terminal or GitHub Actions CI — with **zero runtime npm dependencies** (`0` packages to install).

- **Browser-Local Companion Tools (Zero Uploads, MIT):**
  - [Repo2Prompt Local Codebase Packer](https://wei1212wei.github.io/repo-to-prompt-local/)
  - [LLM Token Counter & 2026 API Cost Calculator](https://wei1212wei.github.io/llm-token-cost-calculator/)
  - [Log & Prompt Secret Redactor](https://wei1212wei.github.io/env-secret-redactor/)
  - [Agent SKILL.md & Cursor .mdc Studio](https://wei1212wei.github.io/ai-skill-builder/)
- **All 27 Free Zero-Backend Dev Tools:** https://wei1212wei.github.io/

---

## Why Run a Context Budget Audit in CI?

1. **Catch bloated `CLAUDE.md` / `AGENTS.md` / `.cursor/rules` files early:** Every extra 2,000 tokens in always-loaded agent rules gets billed on *every single turn* across your whole team.
2. **Spot hidden context hogs:** Generated JSON fixtures, SVG dumps, and unignored build artifacts silently destroy prompt cache hit rates and push sessions into truncation.
3. **Block leaked credentials before commits or prompts:** Runs a built-in zero-dependency regex scanner for Anthropic, OpenAI, GitHub, AWS, Stripe, JWT, and database credential URLs.

---

## 30-Second Quickstart

```bash
# 1. Clone (zero npm install needed!)
git clone https://github.com/wei1212wei/ai-context-budget-cli.git
cd ai-context-budget-cli

# 2. Audit any repository directory
node bin/ctx-budget.mjs .

# 3. Enforce CI guardrails (fail if agent rules > 1500 tokens OR any secret leak is found)
node bin/ctx-budget.mjs . --max-rules-tokens 1500 --fail-on-secret --markdown

# 4. Run built-in unit & CLI tests (Node 18+)
node --test
```

---

## Zero-Dependency MIT Starter Suite (All Green CI)

| Repository | What it solves |
| :--- | :--- |
| [git-agent-hooks](https://github.com/wei1212wei/git-agent-hooks) | Native Git `pre-commit` & `pre-push` guardrails (zero Husky) blocking `.env`/secrets/conflicts & direct pushes to `main` across Claude Code, Cursor, Codex & terminals |
| [claude-code-guardrails-kit](https://github.com/wei1212wei/claude-code-guardrails-kit) | Hardened `.claude/settings.json` + fail-closed `guard-bash.sh` & branch-aware `guard-main-push.sh` (`v1.0.1`) |
| [mcp-server-minimal-starter](https://github.com/wei1212wei/mcp-server-minimal-starter) | Pure Node 18+ JSON-RPC 2.0 stdio MCP server (`0` npm deps) with E2E stdio tests |
| [llm-prompt-eval-starter](https://github.com/wei1212wei/llm-prompt-eval-starter) | Zero-dep LLM prompt regression runner with hard-fail `assert` vs soft `warn` severities (`v1.1.0`) |
| [ai-context-budget-cli](https://github.com/wei1212wei/ai-context-budget-cli) | Terminal & CI repo token budget, agent-rule bloat & secret-leak auditor |
| [chrome-mv3-zero-backend-starter](https://github.com/wei1212wei/chrome-mv3-zero-backend-starter) | Review-friendly Chrome MV3 boilerplate + `privacy.html` + CWS preflight CLI |

---

## Want 10 Lean (<35-Line) Stack-Specific `AGENTS.md` Templates + 50 Engineering Prompts?

Grab our **[2026 AI Coding Agent Playbook & 50-Prompt Vault](https://weiwave3.gumroad.com/l/ai-coding-vault/LAUNCH25)** (**$3.75 one-time** — 25% off $5 with code `LAUNCH25`):
- 10 token-efficient (`<35`-line) `AGENTS.md` / `CLAUDE.md` templates across major stacks
- 50 copy-paste engineering prompts (architecture, debugging, security audit & refactoring prompts — Markdown + PromptSlash JSON)
- Standalone zero-dependency Node CLI log secret redactor

*(Free `$0+` Starter Pack also available at https://weiwave3.gumroad.com/l/dpxrvc)*

## License
MIT
