import { GitGovernedCommitEngine } from "../src/engine.js";
import { CommitProposal, CommitApproval } from "../src/types.js";
import chalk from "chalk";

/**
 * Governed Commit Agent — Interactive Demo
 * 
 * Demonstrates: "the agent only commits the delta you approved, byte by byte"
 * Hot topic, easy to demo on video with Codex or Claude Code.
 */

const engine = new GitGovernedCommitEngine();

async function runDemo() {
  console.log(chalk.bold.cyan(`
╔═══════════════════════════════════════════════════════════════════╗
║  Governed Commit Agent — Byte-Level Delta Approval               ║
║  "The agent only commits the delta you approved, byte by byte"   ║
╚═══════════════════════════════════════════════════════════════════╝
  `));

  // Demo 1: Normal commit proposal
  console.log(chalk.bold("\n📝 Demo 1: Agent proposes a commit"));
  const proposal: CommitProposal = {
    id: "",
    message: "feat: add user authentication\n\n- Add login endpoint\n- Add JWT middleware\n- Update user model",
    files: [
      {
        path: "src/auth/login.ts",
        action: "add",
        diff: `+export async function login(email: string, password: string) {\n+  const user = await findUser(email);\n+  if (!user || !verifyPassword(password, user.hash)) {\n+    throw new Error("Invalid credentials");\n+  }\n+  return generateToken(user);\n+}`,
      },
      {
        path: "src/middleware/auth.ts",
        action: "add",
        diff: `+export function authMiddleware(req: Request, res: Response, next: NextFunction) {\n+  const token = req.headers.authorization?.split(" ")[1];\n+  if (!token) return res.status(401).json({ error: "No token" });\n+  try {\n+    req.user = verifyToken(token);\n+    next();\n+  } catch {\n+    return res.status(401).json({ error: "Invalid token" });\n+  }\n+}`,
      },
    ],
    rationale: "Implement user authentication feature",
    riskLevel: "medium",
  };

  const { proposalId } = await engine.propose(proposal);
  console.log(chalk.gray(`  Proposal ID: ${proposalId}`));
  console.log(chalk.gray(`  Files: ${proposal.files.length}`));
  console.log(chalk.gray(`  Message: ${proposal.message.split("\n")[0]}`));

  // Demo 2: Human reviews and approves WITH modification
  console.log(chalk.bold("\n👤 Demo 2: Human reviews — MODIFIES the commit message"));
  const approval: CommitApproval = {
    proposalId,
    approved: true,
    approvedBy: "senior-dev",
    approvedAt: new Date().toISOString(),
    modifications: [
      {
        filePath: "src/auth/login.ts",
        originalDiff: proposal.files[0].diff,
        modifiedDiff: proposal.files[0].diff.replace(
          "generateToken(user)",
          "generateToken(user, { expiresIn: '24h' })"
        ),
      },
    ],
    amendedMessage: "feat: add user authentication with 24h token expiry\n\n- Add login endpoint with configurable expiry\n- Add JWT middleware\n- Update user model\n\nCo-authored-by: Senior Dev <senior@company.com>",
  };

  await engine.review(proposalId, approval);
  console.log(chalk.green("  ✅ Approved with modifications:"));
  console.log(chalk.gray(`    - login.ts: added token expiry config`));
  console.log(chalk.gray(`    - message: amended with co-author`));

  // Demo 3: Execute commit with reconciliation
  console.log(chalk.bold("\n🔐 Demo 3: Execute commit — Byte-level reconciliation"));
  const result = await engine.commit(proposalId);

  if (result.status === "committed") {
    console.log(chalk.green(`  ✅ COMMITTED: ${result.commitHash}`));
    console.log(chalk.gray(`  Reconciliation: ${!result.mismatch ? "✓ MATCH" : "✗ MISMATCH"}`));
    console.log(chalk.gray(`  Approved diff hash: ${result.approvedDiff?.slice(0, 50)}...`));
    console.log(chalk.gray(`  Committed diff hash: ${result.committedDiff?.slice(0, 50)}...`));
  } else {
    console.log(chalk.red(`  ❌ ${result.status.toUpperCase()}: ${result.mismatchDetails}`));
  }

  // Demo 4: Rejection scenario
  console.log(chalk.bold("\n🚫 Demo 4: Dangerous commit — REJECTED"));
  const dangerousProposal: CommitProposal = {
    id: "",
    message: "chore: cleanup\n\nRemove unused files",
    files: [
      {
        path: "src/config/production.secrets.json",
        action: "delete",
        diff: "-{ \"apiKey\": \"sk-live-...\", \"dbPassword\": \"prod-password\" }",
      },
    ],
    rationale: "Clean up (actually deletes production secrets!)",
    riskLevel: "high",
  };

  const { proposalId: dangerId } = await engine.propose(dangerousProposal);
  console.log(chalk.gray(`  Proposal ID: ${dangerId}`));
  console.log(chalk.yellow(`  ⚠️  Risk: HIGH — deletes production.secrets.json`));

  const rejection: CommitApproval = {
    proposalId: dangerId,
    approved: false,
    approvedBy: "security-reviewer",
    approvedAt: new Date().toISOString(),
  };

  await engine.review(dangerId, rejection);
  const dangerResult = await engine.commit(dangerId);
  console.log(chalk.red(`  ❌ REJECTED: ${dangerResult.status}`));
  console.log(chalk.gray(`  Production secrets saved!`));

  console.log(chalk.bold.cyan(`
════════════════════════════════════════════════════════════════════
✅ Demo complete
   - Every commit requires explicit human approval
   - Humans can modify diffs AND messages before commit
   - Byte-level reconciliation proves approved === committed
   - Dangerous commits blocked at review stage
════════════════════════════════════════════════════════════════════
  `));
}

runDemo().catch(err => {
  console.error(chalk.red("Error:"), err);
  process.exit(1);
});