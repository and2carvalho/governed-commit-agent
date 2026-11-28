#!/usr/bin/env node
import { createGovernedCommitEngine } from "./engine.js";
import { CommitProposal, CommitApproval } from "./types.js";
import chalk from "chalk";

/**
 * CLI for Governed Commit Agent
 * Usage: governed-commit propose <file> <message> --diff <diff>
 *        governed-commit review <proposalId> --approve|--reject [--amend-message]
 *        governed-commit commit <proposalId>
 */

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  const engine = createGovernedCommitEngine();

  switch (command) {
    case "propose": {
      const file = args[1];
      const message = args[2];
      const diffIndex = args.indexOf("--diff");
      const diff = diffIndex !== -1 ? args[diffIndex + 1] : "";

      if (!file || !message) {
        console.error(chalk.red("Usage: governed-commit propose <file> <message> --diff <diff>"));
        process.exit(1);
      }

      const proposal: CommitProposal = {
        id: "",
        message,
        files: [{ path: file, action: "modify", diff }],
        rationale: "CLI proposed commit",
        riskLevel: "medium",
      };

      const { proposalId } = await engine.propose(proposal);
      console.log(chalk.green(`Proposal created: ${proposalId}`));
      console.log(chalk.gray(`Run: governed-commit review ${proposalId} --approve`));
      break;
    }

    case "review": {
      const proposalId = args[1];
      const approve = args.includes("--approve");
      const reject = args.includes("--reject");
      const amendIndex = args.indexOf("--amend-message");
      const amendMessage = amendIndex !== -1 ? args[amendIndex + 1] : undefined;

      if (!proposalId || (approve === reject)) {
        console.error(chalk.red("Usage: governed-commit review <proposalId> --approve|--reject [--amend-message <msg>]"));
        process.exit(1);
      }

      const approval: CommitApproval = {
        proposalId,
        approved: approve,
        approvedBy: "cli-user",
        approvedAt: new Date().toISOString(),
        amendedMessage: amendMessage,
      };

      await engine.review(proposalId, approval);
      console.log(chalk.green(approve ? "Approved" : "Rejected"));
      if (approve) {
        console.log(chalk.gray(`Run: governed-commit commit ${proposalId}`));
      }
      break;
    }

    case "commit": {
      const proposalId = args[1];
      if (!proposalId) {
        console.error(chalk.red("Usage: governed-commit commit <proposalId>"));
        process.exit(1);
      }

      const result = await engine.commit(proposalId);
      if (result.status === "committed") {
        console.log(chalk.green(`✅ Committed: ${result.commitHash}`));
        console.log(chalk.gray(`Diff reconciled: ${!result.mismatch ? "✓" : "✗ MISMATCH"}`));
      } else if (result.status === "rejected") {
        console.log(chalk.yellow("Commit rejected (not approved)"));
      } else {
        console.error(chalk.red(`Failed: ${result.mismatchDetails}`));
      }
      break;
    }

    default:
      console.log(`
Governed Commit Agent — CLI

Commands:
  propose <file> <message> --diff <diff>   Create a commit proposal
  review <proposalId> --approve|--reject   Review a proposal
  commit <proposalId>                      Execute approved commit

Example:
  governed-commit propose src/config.json "fix: update config" --diff "@@ -1,3 +1,4 @@\n version: 1.0.0\n+env: production"
  governed-commit review gc-123 --approve
  governed-commit commit gc-123
      `);
  }
}

main().catch(err => {
  console.error(chalk.red("Error:"), err);
  process.exit(1);
});