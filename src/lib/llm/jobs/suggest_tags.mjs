import { runStructuredLlmJob } from "../adapter.mjs";

export const SUGGEST_TAGS_SCHEMA = {
  type: "object",
  properties: {
    suggested_tags: { type: "array", items: { type: "string" } },
    remove_tags: { type: "array", items: { type: "string" } },
    reason: { type: "string" },
  },
  required: ["suggested_tags", "remove_tags", "reason"],
};

function buildSuggestTagsInput(node) {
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
        }
      : null,
    recentContributions: (node.contributions ?? []).slice(0, 5).map((item) => ({
      id: item.id,
      qualityTags: item.qualityTags,
      qualityScore: item.qualityScore,
      voteScore: item.voteScore,
      recommendedScore: item.recommendedScore,
    })),
    pathEdges: (node.pathEdges ?? []).slice(0, 6).map((edge) => ({
      edgeType: edge.edgeType,
      distanceM: edge.distanceM,
      slopeNote: edge.slopeNote,
    })),
  };
}

function buildSuggestTagsPrompt(node) {
  const input = buildSuggestTagsInput(node);
  return {
    system: `You are an assistant for a community-maintained trail panorama map.
Suggest concise, reusable tags for a place node.
Return only valid JSON matching the requested schema.
Do not wrap the answer in markdown fences.
Do not add commentary before or after the JSON.
All object keys must be quoted exactly as required by the schema.`,
    prompt: `Suggest Korean/English-compatible short tags for this trail panorama node.

Rules:
- suggested_tags should contain short reusable tags, ideally 3-8 items.
- remove_tags should only include tags that are clearly redundant, vague, or not supported.
- Do not invent detailed facts not implied by the input.
- Keep tags lowercase when using English words.
- reason should be 1-3 Korean sentences.
- Output must be a single JSON object.
- Use these exact keys: "suggested_tags", "remove_tags", "reason".

Example output:
{
  "suggested_tags": ["trail_entrance", "stairs"],
  "remove_tags": ["generic_tag"],
  "reason": "짧은 한국어 설명"
}

Input JSON:
${JSON.stringify(input, null, 2)}`,
  };
}

export async function suggestNodeTags(node) {
  const prompt = buildSuggestTagsPrompt(node);
  return runStructuredLlmJob({
    system: prompt.system,
    prompt: prompt.prompt,
    schema: SUGGEST_TAGS_SCHEMA,
    maxOutputTokens: 450,
    metadata: {
      jobType: "suggest_tags",
      targetType: "place_node",
      targetId: node.id,
    },
  });
}
