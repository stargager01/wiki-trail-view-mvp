import { runStructuredLlmJob } from "../adapter.mjs";

export const GENERATE_SUMMARY_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    warnings: { type: "array", items: { type: "string" } },
    confidence: { type: "number" },
  },
  required: ["summary", "warnings", "confidence"],
};

export function buildGenerateSummaryInput(node) {
  return {
    node: {
      id: node.id,
      title: node.title,
      description: node.description,
      tags: node.tags,
      lat: node.lat,
      lng: node.lng,
      headingHint: node.headingHint,
    },
    representativeContribution: node.representativeContribution
      ? {
          id: node.representativeContribution.id,
          heading: node.representativeContribution.heading,
          qualityScore: node.representativeContribution.qualityScore,
          qualityTags: node.representativeContribution.qualityTags,
          voteScore: node.representativeContribution.voteScore,
          recommendedScore: node.representativeContribution.recommendedScore,
        }
      : null,
    recentContributions: (node.contributions ?? []).slice(0, 5).map((item) => ({
      id: item.id,
      heading: item.heading,
      qualityScore: item.qualityScore,
      qualityTags: item.qualityTags,
      voteScore: item.voteScore,
      recommendedScore: item.recommendedScore,
      createdAt: item.createdAt,
    })),
    pathEdges: (node.pathEdges ?? []).slice(0, 6).map((edge) => ({
      id: edge.id,
      edgeType: edge.edgeType,
      distanceM: edge.distanceM,
      slopeNote: edge.slopeNote,
    })),
  };
}

export function buildGenerateSummaryPrompt(node) {
  const input = buildGenerateSummaryInput(node);
  return {
    system: `You are an assistant for a community-maintained trail panorama map.
Write concise, factual summaries for place nodes.
You must return only valid JSON matching the requested schema.
Do not include markdown fences or extra prose.`,
    prompt: `Create a Korean summary draft for this place node.

Rules:
- Keep the summary to 2-4 sentences.
- Mention useful trail or navigation context when supported by the data.
- Do not invent facts that are not implied by the input.
- warnings should be short Korean phrases about uncertainty or missing data.
- confidence must be a number between 0 and 1.

Input JSON:
${JSON.stringify(input, null, 2)}`,
  };
}

export async function generateNodeSummary(node) {
  const prompt = buildGenerateSummaryPrompt(node);
  return runStructuredLlmJob({
    system: prompt.system,
    prompt: prompt.prompt,
    schema: GENERATE_SUMMARY_SCHEMA,
    maxOutputTokens: 500,
    metadata: {
      jobType: "generate_summary",
      targetType: "place_node",
      targetId: node.id,
    },
  });
}
