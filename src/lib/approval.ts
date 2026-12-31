import type { Approval, Render, Video } from "@prisma/client";
import { ReviewDecision } from "@prisma/client";
import { getObjectBuffer } from "./storage";
import { sha256Hex } from "./hash";

export type ApprovalValidity =
  | { valid: true; approval: Approval }
  | { valid: false; reason: string };

export async function recomputeRenderHash(render: Render): Promise<string> {
  const buf = await getObjectBuffer(render.storageKey);
  return sha256Hex(buf);
}

export function isApprovalRowValid(
  approval: Approval,
  render: Render,
  currentFileHash: string,
): boolean {
  if (approval.decision !== ReviewDecision.APPROVED) return false;
  if (approval.revokedAt || approval.invalidatedAt) return false;
  if (approval.renderId !== render.id) return false;
  if (approval.fileSha256 !== currentFileHash) return false;
  if (render.sha256 !== currentFileHash) return false;
  return true;
}

export async function getValidApproval(
  video: Video,
  render: Render | null,
  approvals: Approval[],
): Promise<ApprovalValidity> {
  if (!render) return { valid: false, reason: "NO_CANDIDATE_RENDER" };
  const currentHash = await recomputeRenderHash(render);
  if (currentHash !== render.sha256) {
    return { valid: false, reason: "FILE_HASH_MISMATCH" };
  }
  const latest = approvals.find((a) => a.decision === ReviewDecision.APPROVED && !a.invalidatedAt && !a.revokedAt);
  if (!latest) return { valid: false, reason: "NO_APPROVAL" };
  if (!isApprovalRowValid(latest, render, currentHash)) {
    return { valid: false, reason: "APPROVAL_INVALID" };
  }
  if (video.candidateRenderId !== render.id) {
    return { valid: false, reason: "CANDIDATE_CHANGED" };
  }
  return { valid: true, approval: latest };
}

export function packagingSnapshotHash(pkg: {
  title: string | null;
  caption: string | null;
  hashtags: string[];
  tags: string[];
  firstComment: string | null;
  options: unknown;
}): string {
  return sha256Hex(
    JSON.stringify({
      title: pkg.title,
      caption: pkg.caption,
      hashtags: pkg.hashtags,
      tags: pkg.tags,
      firstComment: pkg.firstComment,
      options: pkg.options,
    }),
  );
}