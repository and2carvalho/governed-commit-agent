# Governed Commit Agent

> **Agent only commits the exact byte-level delta you approved — demo with Codex/Claude Code.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![simple-git](https://img.shields.io/badge/simple--git-3.22-orange)](https://github.com/steveukx/git-js)
[![Vercel AI SDK](https://img.shields.io/badge/Vercel_AI_SDK-3.4-black)](https://sdk.vercel.ai/docs)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## The Problem

AI coding agents (Codex, Claude Code, Cursor) can commit arbitrary changes:

```
Agent: "I'll commit the fix"
Agent: git add . && git commit -m "fix" && git push
       → Also commits: .env, secrets, unrelated refactors, debug code
```

No review, no diff control, no proof that what was committed matches what was approved.

## The Solution: Governed Commit

```
Agent proposes commit → Human reviews diff + message → Approves EXACT delta → System commits → Reconciles
```

```mermaid
flowchart LR
    A[Agent proposes commit] --> B{Human reviews diff + message}
    B -- Approved --> C[System commits]
    B -- Rejected / Modified --> D[Blocked or amended]
    C --> E[Byte-level reconciliation: approved === committed]
    E --> F[Commit hash + audit proof]
    style B fill:#f96,stroke:#333
    style D fill:#f66,stroke:#333,color:#fff
    style E fill:#6f6,stroke:#333,color:#fff
```

**Key properties:**
- **Agent proposes, human decides** — every commit requires explicit approval
- **Byte-level delta control** — human can modify individual file diffs before commit
- **Message amendment** — human can improve commit messages, add co-authors
- **Cryptographic reconciliation** — proves approved diff === committed diff
- **Dangerous commits blocked** — secrets, mass deletions, force pushes caught at review

## Installation

```bash
npm install
npm run build
```

## How to run

```bash
# Run interactive demo (4 scenarios: propose, approve with modification, commit with reconciliation, reject dangerous commit)
npm run demo

# CLI usage (after build)
governed-commit propose src/auth.ts "feat: add login" --diff "@@ -1,3 +1,5 @@ ..."
governed-commit review gc-abc123 --approve --amend-message "feat: add login with tests"
governed-commit commit gc-abc123
```

## Core Concepts

### CommitProposal
What the agent wants to commit:

```typescript
{
  message: "feat: add authentication\n\n- Login endpoint\n- JWT middleware",
  files: [
    { path: "src/auth/login.ts", action: "add", diff: "+export function login()..." },
    { path: "src/middleware/auth.ts", action: "add", diff: "+export function auth()..." }
  ],
  rationale: "Implement auth feature",
  riskLevel: "medium"
}
```

### CommitApproval
Human review decision:

```typescript
{
  proposalId: "gc-123",
  approved: true,
  approvedBy: "senior-dev",
  modifications: [
    { filePath: "src/auth/login.ts", originalDiff: "...", modifiedDiff: "+export function login(opts)..." }
  ],
  amendedMessage: "feat: add auth with configurable expiry\n\nCo-authored-by: Senior Dev <senior@co.com>"
}
```

### CommitResult
Proof of reconciliation:

```typescript
{
  status: "committed",
  commitHash: "abc123def",
  approvedDiff: "...",
  committedDiff: "...",
  mismatch: false  // approved === committed
}
```

## Demo Output

```
📝 Demo 1: Agent proposes a commit
  Proposal ID: gc-1704067200-abc123
  Files: 2
  Message: feat: add user authentication

👤 Demo 2: Human reviews — MODIFIES the commit message
  ✅ Approved with modifications:
    - login.ts: added token expiry config
    - message: amended with co-author

🔐 Demo 3: Execute commit — Byte-level reconciliation
  ✅ COMMITTED: a1b2c3d4
  Reconciliation: ✓ MATCH

🚫 Demo 4: Dangerous commit — REJECTED
  ⚠️  Risk: HIGH — deletes production.secrets.json
  ❌ REJECTED: rejected
  Production secrets saved!
```

## Integration with AI Coding Agents

### Codex / Claude Code

```bash
# Agent proposes via tool call
propose_commit({
  message: "fix: handle null user",
  files: [{ path: "src/user.ts", action: "modify", diff: "@@ -10,7 +10,9 @@\n+  if (!user) return null;\n" }]
})

# Human reviews in terminal
governed-commit review gc-abc123 --approve --amend-message "fix: handle null user\n\nCloses #42"

# Agent executes after approval
governed-commit commit gc-abc123
```

### VS Code Extension (future)
- Inline diff review in editor
- One-click approve/modify/reject
- Commit message templates

## Origin

Extracted from **SEIF Protocol** (`seif-application` governed commit + `seif-core` git operations).
Adapted for **Vercel AI SDK + simple-git**.

## Related Vitrines

| Project | Description |
|---------|-------------|
| [authority-by-selection](https://github.com/and2carvalho/authority-by-selection) | Execution reconciliation blocks prompt injection |
| [transparency-protocol](https://github.com/and2carvalho/transparency-protocol) | Sigstore-style transparency log |
| [agent-room-demo](https://github.com/and2carvalho/agent-room-demo) | Multi-Agent Comm with loop protection |

## License

MIT — see [LICENSE](LICENSE)
