import { simpleGit, SimpleGit } from "simple-git";
import {
  CommitProposal,
  CommitApproval,
  CommitResult,
  GovernedCommitEngine,
  CommitProposalSchema,
  CommitApprovalSchema,
  CommitResultSchema,
  computeDiffHash,
} from "./types.js";

export class GitGovernedCommitEngine implements GovernedCommitEngine {
  private git: SimpleGit;
  private proposals = new Map<string, CommitProposal>();
  private approvals = new Map<string, CommitApproval>();
  private results = new Map<string, CommitResult>();
  private repoPath: string;

  constructor(repoPath: string = process.cwd()) {
    this.repoPath = repoPath;
    this.git = simpleGit(repoPath);
  }

  private generateId(): string {
    return `gc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  async propose(proposal: CommitProposal): Promise<{ proposalId: string; status: "pending" }> {
    const validated = CommitProposalSchema.parse(proposal);
    const proposalId = this.generateId();
    this.proposals.set(proposalId, { ...validated, id: proposalId });
    return { proposalId, status: "pending" };
  }

  async review(proposalId: string, approval: CommitApproval): Promise<CommitApproval> {
    const validated = CommitApprovalSchema.parse(approval);
    if (!this.proposals.has(proposalId)) {
      throw new Error(`Proposal ${proposalId} not found`);
    }
    this.approvals.set(proposalId, validated);
    return validated;
  }

  async commit(proposalId: string): Promise<CommitResult> {
    const proposal = this.proposals.get(proposalId);
    const approval = this.approvals.get(proposalId);

    if (!proposal) throw new Error(`Proposal ${proposalId} not found`);
    if (!approval || !approval.approved) {
      const result: CommitResult = {
        proposalId,
        status: "rejected",
        mismatch: false,
      };
      this.results.set(proposalId, result);
      return result;
    }

    try {
      // Stage the approved files
      for (const file of proposal.files) {
        if (file.action === "delete") {
          await this.git.rm(file.path);
        } else {
          // For demo, we assume files are already staged/modified in working dir
          // In production, you'd apply the diff to a temp worktree
          await this.git.add(file.path);
        }
      }

      // Commit with approved message (or amended message)
      const commitMessage = approval.amendedMessage || proposal.message;
      const author = proposal.author
        ? `${proposal.author.name} <${proposal.author.email}>`
        : undefined;

      if (author) {
        await this.git.commit(commitMessage, undefined, { "--author": author });
      } else {
        await this.git.commit(commitMessage);
      }

      // Get the actual commit hash
      const log = await this.git.log({ maxCount: 1 });
      const commitHash = log.latest?.hash || "unknown";

      // Compute the actual diff that was committed
      const committedDiff = await this.getCommittedDiff(commitHash);
      const approvedDiff = this.computeApprovedDiff(proposal, approval.modifications);

      const reconciled = this.reconcile(proposalId, approvedDiff, committedDiff);

      const result: CommitResult = {
        proposalId,
        status: reconciled.mismatch ? "failed" : "committed",
        commitHash,
        approvedDiff,
        committedDiff,
        mismatch: reconciled.mismatch,
        mismatchDetails: reconciled.mismatchDetails,
      };

      this.results.set(proposalId, result);
      return result;
    } catch (error) {
      const result: CommitResult = {
        proposalId,
        status: "failed",
        mismatch: false,
        mismatchDetails: error instanceof Error ? error.message : String(error),
      };
      this.results.set(proposalId, result);
      return result;
    }
  }

  reconcile(proposalId: string, approvedDiff: string, committedDiff: string): CommitResult {
    const mismatch = computeDiffHash(approvedDiff) !== computeDiffHash(committedDiff);
    return {
      proposalId,
      status: mismatch ? "failed" : "committed",
      approvedDiff,
      committedDiff,
      mismatch,
      mismatchDetails: mismatch
        ? `Diff hash mismatch: approved=${computeDiffHash(approvedDiff)}, committed=${computeDiffHash(committedDiff)}`
        : undefined,
    };
  }

  private computeApprovedDiff(proposal: CommitProposal, modifications?: CommitApproval["modifications"]): string {
    let diffs: string[] = [];

    for (const file of proposal.files) {
      let fileDiff = file.diff;
      if (modifications) {
        const mod = modifications.find(m => m.filePath === file.path);
        if (mod) fileDiff = mod.modifiedDiff;
      }
      diffs.push(`--- a/${file.path}\n+++ b/${file.path}\n${fileDiff}`);
    }

    return diffs.join("\n");
  }

  private async getCommittedDiff(commitHash: string): Promise<string> {
    try {
      const diff = await this.git.diff([`${commitHash}^..${commitHash}`]);
      return diff;
    } catch {
      return "";
    }
  }

  // Query methods
  getProposal(proposalId: string): CommitProposal | undefined {
    return this.proposals.get(proposalId);
  }

  getApproval(proposalId: string): CommitApproval | undefined {
    return this.approvals.get(proposalId);
  }

  getResult(proposalId: string): CommitResult | undefined {
    return this.results.get(proposalId);
  }
}

export function createGovernedCommitEngine(repoPath?: string): GovernedCommitEngine {
  return new GitGovernedCommitEngine(repoPath);
}