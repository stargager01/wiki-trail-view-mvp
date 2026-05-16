import { getNodeById } from "../../lib/repositories.mjs";

export async function runProposeMergeTool(parameters) {
  const { placeNodeId, proposedDescription, suggestedTags } = parameters ?? {};
  if (typeof placeNodeId !== "string" || !placeNodeId.trim()) {
    throw new Error("placeNodeId must be a non-empty string.");
  }
  if (typeof proposedDescription !== "string") {
    throw new Error("proposedDescription must be a string.");
  }
  if (!Array.isArray(suggestedTags) || suggestedTags.some((tag) => typeof tag !== "string")) {
    throw new Error("suggestedTags must be an array of strings.");
  }

  const node = await getNodeById(placeNodeId);
  if (!node) {
    throw new Error(`Node not found: ${placeNodeId}`);
  }

  return {
    proposalType: "merge_style_update",
    placeNodeId,
    currentDescription: node.description,
    currentTags: node.tags ?? [],
    proposedDescription: proposedDescription.trim(),
    suggestedTags: suggestedTags.map((tag) => tag.trim()).filter(Boolean),
    evidence: {
      nodeTitle: node.title,
      contributionCount: node.contributions?.length ?? 0,
      pathEdgeCount: node.pathEdges?.length ?? 0,
      representativeContributionId: node.representativeContribution?.id ?? null,
    },
    riskFlags: [
      "Proposal only; no DB write was performed.",
      "Suggested tags and description should be reviewed before application.",
    ],
  };
}
