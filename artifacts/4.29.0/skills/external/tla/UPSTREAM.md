# Upstream Provenance (`tla`)

- Source repository: `https://github.com/aidenybai/tla-ts`
- Source path: `skills/tla/SKILL.md`
- Commit: `d3a5d1075632b8b63ef323612ac563da9b4c07c2`
- License: MIT
- Local adaptations for Development System:
  - Removed instruction to write regression automated tests after a counterexample; replaced with fixing the cause, rerunning `npx tla`, and verifying the real scenario on the running product (`verificar`) per the standing zero-automated-tests rule.
  - Scoped activation to conditional critical state, concurrency, money, and retry paths and trimmed optional statechart-view boilerplate for context efficiency.
