import { z } from "zod";

/**
 * Governed Commit for Code Agents
 * 
 * The agent proposes a commit with a specific diff. The human reviews and
 * approves the EXACT byte-level delta. The system then commits only what
 * was approved — nothing more, nothing less.
 * 
 * Based on SEIF's governed commit (seif-application + seif-core git operations),
 * adapted for Vercel AI SDK + simple-git.
 */

export const CommitProposalSchema = z.object({
  id: z.string(),
  message: z.string(),           // commit message
  files: z.array(z.object({      // files to include
    path: z.string(),
    action: z.enum(["add", "modify", "delete"]),
    diff: z.string(),            // unified diff (for modify) or full content (for add)
  })),
  author: z.object({
    name: z.string(),
    email: z.string(),
  }).optional(),
  rationale: z.string(),         // why this commit
  riskLevel: z.enum(["low", "medium", "high"]),
});

export type CommitProposal = z.infer<typeof CommitProposalSchema>;

export const CommitApprovalSchema = z.object({
  proposalId: z.string(),
  approved: z.boolean(),
  approvedBy: z.string(),
  approvedAt: z.string(),
  modifications: z.array(z.object({  // human modifications to the commit
    filePath: z.string(),
    originalDiff: z.string(),
    modifiedDiff: z.string(),
  })).optional(),
  amendedMessage: z.string().optional(),
});

export type CommitApproval = z.infer<typeof CommitApprovalSchema>;

export const CommitResultSchema = z.object({
  proposalId: z.string(),
  status: z.enum(["pending", "approved", "rejected", "committed", "failed"]),
  commitHash: z.string().optional(),
  approvedDiff: z.string().optional(),   // the exact diff approved
  committedDiff: z.string().optional(),  // what was actually committed
  mismatch: z.boolean().default(false),
  mismatchDetails: z.string().optional(),
});

export type CommitResult = z.infer<typeof CommitResultSchema>;

export interface GovernedCommitEngine {
  propose(proposal: CommitProposal): Promise<{ proposalId: string; status: "pending" }>;
  review(proposalId: string, approval: CommitApproval): Promise<CommitApproval>;
  commit(proposalId: string): Promise<CommitResult>;
  reconcile(proposalId: string, approvedDiff: string, committedDiff: string): CommitResult;
}

export function computeDiffHash(diff: string): string {
  // Simple hash for demo — production would use crypto.subtle
  let hash = 0;
  for (let i = 0; i < diff.length; i++) {
    hash = ((hash << 5) - hash) + diff.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(8, "0");
}