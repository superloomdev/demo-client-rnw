---
description: Pre-commit protocol and code quality for demo-client-rnw
---

# Demo Client RNW Workflow

The pre-commit protocol for the demo-client-rnw app. Pass the local gates before commit. Before a push to `main`, also run full local verification.

Invoke as: `/demo-client-rnw`

## Operating Principle

> **CI is the second line of defense, not the first.** A CI run that fails on something testable locally is wasted pipeline time and a polluted git log. The Pre-Commit Protocol catches issues before they reach GitHub.

## Pre-Commit Protocol (mandatory, every commit)

### Gate 1: Fresh install (web host)

Wipe `node_modules/` and `package-lock.json` for a truly clean state. Everything must come from the registry - no stale dependencies, no hoisted modules from a previous session.

```bash
# Cwd = codebase-demo-client-rnw/hosts/web
set -o pipefail; rm -rf node_modules package-lock.json && npm install 2>&1 | tail -5
```

### Gate 2: Lint

// turbo
```bash
# Cwd = codebase-demo-client-rnw
set -o pipefail; npm run lint 2>&1 | tail -10
```

Must exit `0` with no errors and no warnings.

### Gate 3: Playwright e2e tests

Build the web host. Then run the guarded Playwright suite. Its configuration starts the preview and walk servers, waits for readiness and stops both servers after testing.

```bash
# Cwd = codebase-demo-client-rnw/hosts/web
npm run build
```

```bash
# Cwd = codebase-demo-client-rnw
set -o pipefail; npm run test:e2e 2>&1 | tail -30
```

Must exit `0` with all tests passing.

### Then commit

Only after all three gates pass:

1. Stage the files in scope for this commit.
2. Commit with a descriptive message.
3. Before each push to `main`, run `npm run verify` from the repository root on the exact content you will push. If that content changes, run it again. The pre-push hook checks the stamp from full verification.

If any gate fails, fix the issue before committing. Never push with a known failure.

## Reference

See `codebase-superloom/docs/dev/testing-local-modules.md` - Pre-Commit Protocol for the full protocol and the rationale behind the fresh-install requirement.
