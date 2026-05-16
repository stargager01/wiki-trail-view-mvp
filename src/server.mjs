import http from "node:http";
import { randomUUID } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { pingDatabase } from "./lib/db.mjs";
import {
  createJobRecord,
  createNode,
  createContribution,
  executeNodeMerge,
  findLatestMergeProposal,
  getNodeById,
  getMergeProposalById,
  listDuplicateCandidates,
  listMergeProposals,
  listRegionEdges,
  listRegionNodes,
  listRegions,
  previewNodeMerge,
  recordMergeProposal,
  recommendRepresentativeContribution,
  setRepresentativeContribution,
  updateMergeProposalStatus,
  updateJobRecord,
  updateNode,
  voteForContribution,
} from "./lib/repositories.mjs";
import { generateNodeSummary } from "./lib/llm/jobs/generate_summary.mjs";
import { findDuplicateNodes } from "./lib/llm/jobs/find_duplicates.mjs";
import { suggestNodeTags } from "./lib/llm/jobs/suggest_tags.mjs";
import { parseContributionMultipart, UPLOADS_DIR } from "./lib/uploads.mjs";

const HOST = process.env.HOST ?? "127.0.0.1";
const PORT = Number.parseInt(process.env.PORT ?? "3100", 10);
const ROOT = resolve(".");
const PUBLIC_DIR = join(ROOT, "public");
const VENDOR_DIR = join(ROOT, "node_modules");
const RUNTIME_DIR = join(ROOT, "runtime");
const DEMO_USER_ID = "00000000-0000-0000-0000-000000000001";
const ADMIN_MERGE_TOKEN = process.env.ADMIN_MERGE_TOKEN ?? null;

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function sendFile(response, filePath) {
  const buffer = await readFile(filePath);
  response.writeHead(200, {
    "Content-Type": contentTypeFor(filePath),
    "Content-Length": buffer.byteLength,
    "Cache-Control": "no-store",
  });
  response.end(buffer);
}

function contentTypeFor(filePath) {
  switch (extname(filePath).toLowerCase()) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "application/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    default:
      return "application/octet-stream";
  }
}

function parseJsonBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    request.on("data", (chunk) => {
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        const body = Buffer.concat(chunks).toString("utf8");
        resolveBody(body ? JSON.parse(body) : {});
      } catch {
        rejectBody(new Error("Invalid JSON body."));
      }
    });
    request.on("error", rejectBody);
  });
}

function isMultipartRequest(request) {
  const contentType = request.headers["content-type"] ?? "";
  return contentType.includes("multipart/form-data");
}

function matchRoute(pathname, pattern) {
  const actual = pathname.split("/").filter(Boolean);
  const expected = pattern.split("/").filter(Boolean);
  if (actual.length !== expected.length) return null;
  const params = {};
  for (let i = 0; i < expected.length; i += 1) {
    const token = expected[i];
    if (token.startsWith(":")) {
      params[token.slice(1)] = actual[i];
      continue;
    }
    if (token !== actual[i]) return null;
  }
  return params;
}

function parseTags(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function requireAdminMergeAuth(request) {
  if (!ADMIN_MERGE_TOKEN) {
    throw new Error("ADMIN_MERGE_TOKEN is not configured.");
  }
  const provided = request.headers["x-admin-merge-token"];
  if (typeof provided !== "string" || provided !== ADMIN_MERGE_TOKEN) {
    const error = new Error("Invalid admin merge token.");
    error.statusCode = 403;
    throw error;
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);
  const pathname = url.pathname;
  const method = request.method ?? "GET";

  try {
    if (method === "GET" && pathname === "/api/health") {
      const db = await pingDatabase();
      sendJson(response, 200, {
        ok: true,
        service: "wiki-trail-view-mvp",
        database: "connected",
        now: db.now,
      });
      return;
    }

    if (method === "GET" && pathname === "/api/regions") {
      sendJson(response, 200, { ok: true, regions: await listRegions() });
      return;
    }

    if (method === "GET" && pathname === "/api/merge-proposals") {
      sendJson(response, 200, { ok: true, proposals: await listMergeProposals() });
      return;
    }

    const regionNodesMatch = matchRoute(pathname, "/api/regions/:id/nodes");
    if (method === "GET" && regionNodesMatch) {
      const nodes = await listRegionNodes(regionNodesMatch.id);
      if (!nodes.length) {
        sendJson(response, 404, { ok: false, error: "Region not found." });
        return;
      }
      sendJson(response, 200, {
        ok: true,
        regionId: regionNodesMatch.id,
        nodes,
      });
      return;
    }

    const regionEdgesMatch = matchRoute(pathname, "/api/regions/:id/edges");
    if (method === "GET" && regionEdgesMatch) {
      sendJson(response, 200, {
        ok: true,
        regionId: regionEdgesMatch.id,
        edges: await listRegionEdges(regionEdgesMatch.id),
      });
      return;
    }

    const nodeMatch = matchRoute(pathname, "/api/nodes/:id");
    if (method === "GET" && nodeMatch) {
      const details = await getNodeById(nodeMatch.id);
      if (!details) {
        sendJson(response, 404, { ok: false, error: "Node not found." });
        return;
      }
      sendJson(response, 200, { ok: true, node: details });
      return;
    }

    const mergeProposalMatch = matchRoute(pathname, "/api/merge-proposals/:id");
    if (method === "GET" && mergeProposalMatch) {
      const proposal = await getMergeProposalById(Number(mergeProposalMatch.id));
      if (!proposal) {
        sendJson(response, 404, { ok: false, error: "Merge proposal not found." });
        return;
      }
      sendJson(response, 200, { ok: true, proposal });
      return;
    }

    if (method === "POST" && pathname === "/api/nodes") {
      const body = await parseJsonBody(request);
      if (
        typeof body.regionId !== "string" ||
        typeof body.title !== "string" ||
        typeof body.lat !== "number" ||
        typeof body.lng !== "number"
      ) {
        sendJson(response, 400, {
          ok: false,
          error: "regionId, title, lat, and lng are required.",
        });
        return;
      }

      const node = await createNode({
        id: body.id ?? `node-${randomUUID()}`,
        regionId: body.regionId,
        title: body.title.trim(),
        description:
          typeof body.description === "string" ? body.description.trim() : "",
        lat: body.lat,
        lng: body.lng,
        altitude:
          typeof body.altitude === "number" ? body.altitude : null,
        headingHint:
          typeof body.headingHint === "number" ? body.headingHint : null,
        tags: parseTags(body.tags),
        createdBy: body.createdBy ?? null,
      });

      sendJson(response, 200, { ok: true, node });
      return;
    }

    if (method === "PATCH" && nodeMatch) {
      const body = await parseJsonBody(request);
      const node = await updateNode(nodeMatch.id, {
        title: typeof body.title === "string" ? body.title.trim() : null,
        description:
          typeof body.description === "string" ? body.description.trim() : null,
        lat: typeof body.lat === "number" ? body.lat : null,
        lng: typeof body.lng === "number" ? body.lng : null,
        altitude:
          typeof body.altitude === "number" ? body.altitude : null,
        headingHint:
          typeof body.headingHint === "number" ? body.headingHint : null,
        tags:
          body.tags !== undefined ? parseTags(body.tags) : null,
      });

      if (!node) {
        sendJson(response, 404, { ok: false, error: "Node not found." });
        return;
      }

      sendJson(response, 200, { ok: true, node });
      return;
    }

    const nodeSummaryMatch = matchRoute(pathname, "/api/nodes/:id/generate-summary");
    if (method === "POST" && nodeSummaryMatch) {
      const node = await getNodeById(nodeSummaryMatch.id);
      if (!node) {
        sendJson(response, 404, { ok: false, error: "Node not found." });
        return;
      }

      const job = await createJobRecord({
        jobType: "generate_summary",
        targetType: "place_node",
        targetId: node.id,
        status: "running",
        resultJson: {
          phase: "started",
        },
      });

      const llmResult = await generateNodeSummary(node);
      await updateJobRecord(job.id, {
        status: llmResult.ok ? "succeeded" : "failed",
        resultJson: llmResult,
      });

      if (!llmResult.ok) {
        sendJson(response, 503, {
          ok: false,
          jobId: job.id,
          error: llmResult.error,
          provider: llmResult.provider,
          model: llmResult.model,
        });
        return;
      }

      sendJson(response, 200, {
        ok: true,
        jobId: job.id,
        provider: llmResult.provider,
        model: llmResult.model,
        result: llmResult.output,
      });
      return;
    }

    const nodeSuggestTagsMatch = matchRoute(pathname, "/api/nodes/:id/suggest-tags");
    if (method === "POST" && nodeSuggestTagsMatch) {
      const node = await getNodeById(nodeSuggestTagsMatch.id);
      if (!node) {
        sendJson(response, 404, { ok: false, error: "Node not found." });
        return;
      }

      const job = await createJobRecord({
        jobType: "suggest_tags",
        targetType: "place_node",
        targetId: node.id,
        status: "running",
        resultJson: { phase: "started" },
      });

      const llmResult = await suggestNodeTags(node);
      await updateJobRecord(job.id, {
        status: llmResult.ok ? "succeeded" : "failed",
        resultJson: llmResult,
      });

      if (!llmResult.ok) {
        sendJson(response, 503, {
          ok: false,
          jobId: job.id,
          error: llmResult.error,
          provider: llmResult.provider,
          model: llmResult.model,
        });
        return;
      }

      sendJson(response, 200, {
        ok: true,
        jobId: job.id,
        provider: llmResult.provider,
        model: llmResult.model,
        result: llmResult.output,
      });
      return;
    }

    const nodeFindDuplicatesMatch = matchRoute(pathname, "/api/nodes/:id/find-duplicates");
    if (method === "POST" && nodeFindDuplicatesMatch) {
      const node = await getNodeById(nodeFindDuplicatesMatch.id);
      if (!node) {
        sendJson(response, 404, { ok: false, error: "Node not found." });
        return;
      }

      const candidates = await listDuplicateCandidates(
        node.regionId,
        node.id,
        node.lat,
        node.lng,
      );
      const job = await createJobRecord({
        jobType: "find_duplicates",
        targetType: "place_node",
        targetId: node.id,
        status: "running",
        resultJson: { phase: "started", candidateCount: candidates.length },
      });

      const llmResult = await findDuplicateNodes(node, candidates);
      await updateJobRecord(job.id, {
        status: llmResult.ok ? "succeeded" : "failed",
        resultJson: llmResult,
      });

      if (!llmResult.ok) {
        sendJson(response, 503, {
          ok: false,
          jobId: job.id,
          error: llmResult.error,
          provider: llmResult.provider,
          model: llmResult.model,
        });
        return;
      }

      sendJson(response, 200, {
        ok: true,
        jobId: job.id,
        provider: llmResult.provider,
        model: llmResult.model,
        result: llmResult.output,
      });
      return;
    }

    if (method === "POST" && pathname === "/api/contributions") {
      const input = isMultipartRequest(request)
        ? await parseContributionMultipart(request)
        : await parseJsonBody(request);

      if (
        typeof input.placeNodeId !== "string" ||
        typeof input.captureType !== "string" ||
        typeof input.imagePath !== "string" ||
        typeof input.lat !== "number" ||
        typeof input.lng !== "number"
      ) {
        sendJson(response, 400, {
          ok: false,
          error:
            "placeNodeId, captureType, imagePath, lat, and lng are required.",
        });
        return;
      }

      const contribution = await createContribution({
        id: input.id ?? `contrib-${randomUUID()}`,
        placeNodeId: input.placeNodeId,
        createdBy: input.createdBy ?? null,
        captureType: input.captureType,
        imagePath: input.imagePath,
        thumbnailPath: input.thumbnailPath ?? null,
        capturedAt: input.capturedAt ?? null,
        lat: input.lat,
        lng: input.lng,
        heading: input.heading ?? null,
        pitch: input.pitch ?? null,
        deviceMeta: input.deviceMeta ?? {},
        qualityScore: input.qualityScore ?? 0,
        qualityTags: input.qualityTags ?? [],
        status: input.status ?? "active",
      });

      sendJson(response, 200, { ok: true, contribution });
      return;
    }

    const contributionVoteMatch = matchRoute(
      pathname,
      "/api/contributions/:id/vote",
    );
    if (method === "POST" && contributionVoteMatch) {
      const body = await parseJsonBody(request);
      if (body.value !== 1 && body.value !== -1) {
        sendJson(response, 400, {
          ok: false,
          error: "value must be 1 or -1.",
        });
        return;
      }
      const vote = await voteForContribution(
        contributionVoteMatch.id,
        body.userId ?? DEMO_USER_ID,
        body.value,
      );
      sendJson(response, 200, { ok: true, vote });
      return;
    }

    const nodeRepresentativeMatch = matchRoute(
      pathname,
      "/api/nodes/:id/representative",
    );
    if (method === "POST" && nodeRepresentativeMatch) {
      const body = await parseJsonBody(request);
      if (typeof body.contributionId !== "string") {
        sendJson(response, 400, {
          ok: false,
          error: "contributionId is required.",
        });
        return;
      }
      const result = await setRepresentativeContribution(
        nodeRepresentativeMatch.id,
        body.contributionId,
      );
      if (!result) {
        sendJson(response, 404, {
          ok: false,
          error: "Representative target not found for node.",
        });
        return;
      }
      sendJson(response, 200, { ok: true, representative: result });
      return;
    }

    const nodeRecommendMatch = matchRoute(
      pathname,
      "/api/nodes/:id/recommend-representative",
    );
    if (method === "POST" && nodeRecommendMatch) {
      const result = await recommendRepresentativeContribution(
        nodeRecommendMatch.id,
      );
      if (!result) {
        sendJson(response, 404, {
          ok: false,
          error: "No contributions available for recommendation.",
        });
        return;
      }
      sendJson(response, 200, { ok: true, recommendation: result });
      return;
    }

    if (method === "POST" && pathname === "/api/merge-proposals") {
      const body = await parseJsonBody(request);
      if (
        typeof body.sourceNodeId !== "string" ||
        typeof body.targetNodeId !== "string" ||
        typeof body.summary !== "string" ||
        typeof body.reason !== "string"
      ) {
        sendJson(response, 400, {
          ok: false,
          error: "sourceNodeId, targetNodeId, summary, and reason are required.",
        });
        return;
      }

      const proposal = await recordMergeProposal({
        sourceNodeId: body.sourceNodeId,
        targetNodeId: body.targetNodeId,
        confidence: typeof body.confidence === "number" ? body.confidence : null,
        summary: body.summary,
        reason: body.reason,
        checklist: Array.isArray(body.checklist) ? body.checklist : [],
        createdBy: body.createdBy ?? DEMO_USER_ID,
      });

      sendJson(response, 200, { ok: true, proposal });
      return;
    }

    if (method === "POST" && pathname === "/api/admin/merge-nodes") {
      const body = await parseJsonBody(request);
      if (
        typeof body.sourceNodeId !== "string" ||
        typeof body.targetNodeId !== "string"
      ) {
        sendJson(response, 400, {
          ok: false,
          error: "sourceNodeId and targetNodeId are required.",
        });
        return;
      }

      const linkedProposal = await findLatestMergeProposal(body.sourceNodeId, body.targetNodeId);
      const preview = await previewNodeMerge(body.sourceNodeId, body.targetNodeId);
      if (body.execute !== true) {
        if (linkedProposal) {
          await updateMergeProposalStatus(linkedProposal.id, "previewed", {
            lastPreview: preview,
          });
        }
        sendJson(response, 200, {
          ok: true,
          mode: "preview",
          preview,
        });
        return;
      }

      requireAdminMergeAuth(request);

      if (typeof body.confirmedSourceNodeId !== "string") {
        sendJson(response, 400, {
          ok: false,
          error: "confirmedSourceNodeId is required when execute=true.",
        });
        return;
      }

      try {
        const result = await executeNodeMerge({
          sourceNodeId: body.sourceNodeId,
          targetNodeId: body.targetNodeId,
          mergedDescription:
            typeof body.mergedDescription === "string" ? body.mergedDescription : null,
          mergedTags: Array.isArray(body.mergedTags) ? body.mergedTags : null,
          representativeContributionId:
            typeof body.representativeContributionId === "string"
              ? body.representativeContributionId
              : null,
          confirmedSourceNodeId: body.confirmedSourceNodeId,
        });

        if (linkedProposal) {
          await updateMergeProposalStatus(linkedProposal.id, "executed", {
            lastPreview: preview,
            lastExecution: result,
          });
        }

        sendJson(response, 200, {
          ok: true,
          mode: "executed",
          preview,
          result,
        });
        return;
      } catch (error) {
        if (linkedProposal) {
          await updateMergeProposalStatus(linkedProposal.id, "failed", {
            lastPreview: preview,
            lastError: error instanceof Error ? error.message : String(error),
          });
        }
        throw error;
      }
    }

    let filePath;
    if (pathname.startsWith("/vendor/")) {
      filePath = resolve(join(VENDOR_DIR, pathname.replace("/vendor/", "")));
      if (!filePath.startsWith(VENDOR_DIR)) {
        sendJson(response, 403, { ok: false, error: "Forbidden." });
        return;
      }
    } else if (pathname.startsWith("/uploads/")) {
      filePath = resolve(join(RUNTIME_DIR, pathname.replace("/uploads/", "uploads/")));
      if (!filePath.startsWith(UPLOADS_DIR)) {
        sendJson(response, 403, { ok: false, error: "Forbidden." });
        return;
      }
    } else {
      const staticPath = pathname === "/" ? "/index.html" : pathname;
      filePath = resolve(join(PUBLIC_DIR, staticPath));
      if (!filePath.startsWith(PUBLIC_DIR)) {
        sendJson(response, 403, { ok: false, error: "Forbidden." });
        return;
      }
    }

    if (
      !filePath.startsWith(PUBLIC_DIR) &&
      !filePath.startsWith(VENDOR_DIR) &&
      !filePath.startsWith(UPLOADS_DIR)
    ) {
      sendJson(response, 403, { ok: false, error: "Forbidden." });
      return;
    }

    const info = await stat(filePath).catch(() => null);
    if (info?.isFile()) {
      await sendFile(response, filePath);
      return;
    }

    sendJson(response, 404, { ok: false, error: "Route not found." });
  } catch (error) {
    sendJson(response, error?.statusCode ?? 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Wiki Trail View MVP listening on http://${HOST}:${PORT}`);
});
