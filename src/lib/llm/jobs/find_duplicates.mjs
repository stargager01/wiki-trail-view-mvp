import { runStructuredLlmJob } from "../adapter.mjs";

export const FIND_DUPLICATES_SCHEMA = {
  type: "object",
  properties: {
    duplicates: {
      type: "array",
      items: { type: "object" },
    },
    summary: { type: "string" },
  },
  required: ["duplicates", "summary"],
};

function buildDuplicateInput(node, candidates) {
  return {
    targetNode: {
      id: node.id,
      title: node.title,
      description: node.description,
      tags: node.tags,
      lat: node.lat,
      lng: node.lng,
      headingHint: node.headingHint,
    },
    candidates: candidates.map((candidate) => ({
      id: candidate.id,
      title: candidate.title,
      description: candidate.description,
      tags: candidate.tags,
      lat: candidate.lat,
      lng: candidate.lng,
      headingHint: candidate.headingHint,
    })).slice(0, 6),
  };
}

function buildFindDuplicatesPrompt(node, candidates) {
  const input = buildDuplicateInput(node, candidates);
  return {
    system: `You are an assistant for a community-maintained trail panorama map.
Find likely duplicate place nodes.
Return only valid JSON matching the requested schema.
Do not wrap the answer in markdown fences.`,
    prompt: `Find duplicate node candidates for the target node.

Rules:
- A duplicate means two nodes likely refer to the same real-world place or waypoint.
- Use title, description, tags, and coordinate proximity.
- Return at most 5 duplicate candidates.
- If there are no strong duplicates, return an empty array.
- Each duplicate item must be an object with keys:
  - "node_id" (string)
  - "score" (number from 0 to 1)
  - "reason" (string, Korean)
- "summary" should be a short Korean explanation of the overall result.

Example output:
{
  "duplicates": [
    {
      "node_id": "node-123",
      "score": 0.82,
      "reason": "제목과 좌표가 매우 가깝고 설명이 비슷합니다."
    }
  ],
  "summary": "중복 가능성이 있는 후보가 1개 있습니다."
}

Input JSON:
${JSON.stringify(input, null, 2)}`,
  };
}

export async function findDuplicateNodes(node, candidates) {
  const prompt = buildFindDuplicatesPrompt(node, candidates);
  return runStructuredLlmJob({
    system: prompt.system,
    prompt: prompt.prompt,
    schema: FIND_DUPLICATES_SCHEMA,
    maxOutputTokens: 500,
    timeoutMs: 90000,
    metadata: {
      jobType: "find_duplicates",
      targetType: "place_node",
      targetId: node.id,
    },
  });
}
