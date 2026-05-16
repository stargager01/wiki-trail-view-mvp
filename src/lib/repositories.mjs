import { query, withTransaction } from "./db.mjs";

function normalizeRegion(row) {
  return {
    id: row.id,
    name: row.name,
    themeType: row.theme_type,
    bounds: row.bounds_geojson,
    createdAt: row.created_at,
  };
}

function normalizeNodeRow(row) {
  return {
    id: row.id,
    regionId: row.region_id,
    title: row.title,
    description: row.description,
    lat: row.lat,
    lng: row.lng,
    altitude: row.altitude,
    headingHint: row.heading_hint,
    tags: row.tags ?? [],
    representativeContributionId: row.representative_contribution_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeContributionRow(row) {
  return {
    id: row.id,
    placeNodeId: row.place_node_id,
    createdBy: row.created_by,
    captureType: row.capture_type,
    imagePath: row.image_path,
    thumbnailPath: row.thumbnail_path,
    capturedAt: row.captured_at,
    lat: row.lat,
    lng: row.lng,
    heading: row.heading,
    pitch: row.pitch,
    deviceMeta: row.device_meta ?? {},
    qualityScore: row.quality_score,
    qualityTags: row.quality_tags ?? [],
    status: row.status,
    createdAt: row.created_at,
    imageUrl: row.image_path,
    voteScore: Number(row.vote_score ?? 0),
    voteCount: Number(row.vote_count ?? 0),
    recommendedScore: 0,
  };
}

function computeRecommendedScore(contribution, isRepresentative = false) {
  const qualityPart = Number(contribution.qualityScore ?? 0) * 100;
  const votePart = Number(contribution.voteScore ?? 0) * 12;
  const countPart = Math.min(Number(contribution.voteCount ?? 0), 5) * 2;
  const headingPart = contribution.heading !== null && contribution.heading !== undefined ? 4 : 0;
  const thumbnailPart = contribution.thumbnailPath ? 3 : 0;
  const repPart = isRepresentative ? 1 : 0;
  return Number((qualityPart + votePart + countPart + headingPart + thumbnailPart + repPart).toFixed(2));
}

export async function listRegions() {
  const result = await query(
    `SELECT id, name, theme_type, bounds_geojson, created_at
     FROM regions
     ORDER BY name ASC`,
  );
  return result.rows.map(normalizeRegion);
}

export async function listRegionNodes(regionId) {
  const result = await query(
    `SELECT id, region_id, title, description, lat, lng, altitude, heading_hint, tags,
            representative_contribution_id, created_at, updated_at
     FROM place_nodes
     WHERE region_id = $1
     ORDER BY title ASC`,
    [regionId],
  );
  return result.rows.map(normalizeNodeRow);
}

export async function listRegionEdges(regionId) {
  const result = await query(
    `SELECT id, region_id, from_place_node_id, to_place_node_id, edge_type, distance_m, slope_note, created_at
     FROM path_edges
     WHERE region_id = $1
     ORDER BY created_at ASC`,
    [regionId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    regionId: row.region_id,
    fromPlaceNodeId: row.from_place_node_id,
    toPlaceNodeId: row.to_place_node_id,
    edgeType: row.edge_type,
    distanceM: row.distance_m,
    slopeNote: row.slope_note,
    createdAt: row.created_at,
  }));
}

export async function getNodeById(nodeId) {
  const nodeResult = await query(
    `SELECT id, region_id, title, description, lat, lng, altitude, heading_hint, tags,
            representative_contribution_id, created_at, updated_at
     FROM place_nodes
     WHERE id = $1`,
    [nodeId],
  );
  const nodeRow = nodeResult.rows[0];
  if (!nodeRow) return null;

  const contributionResult = await query(
    `SELECT c.id, c.place_node_id, c.created_by, c.capture_type, c.image_path, c.thumbnail_path, c.captured_at,
            c.lat, c.lng, c.heading, c.pitch, c.device_meta, c.quality_score, c.quality_tags, c.status, c.created_at,
            COALESCE(SUM(v.value), 0) AS vote_score,
            COUNT(v.id) AS vote_count
     FROM panorama_contributions c
     LEFT JOIN contribution_votes v ON v.contribution_id = c.id
     WHERE place_node_id = $1
     GROUP BY c.id
     ORDER BY created_at DESC`,
    [nodeId],
  );

  const edgeResult = await query(
    `SELECT id, region_id, from_place_node_id, to_place_node_id, edge_type, distance_m, slope_note, created_at
     FROM path_edges
     WHERE from_place_node_id = $1 OR to_place_node_id = $1
     ORDER BY created_at ASC`,
    [nodeId],
  );

  const contributions = contributionResult.rows.map(normalizeContributionRow);
  contributions.forEach((contribution) => {
    contribution.recommendedScore = computeRecommendedScore(
      contribution,
      contribution.id === nodeRow.representative_contribution_id,
    );
  });
  const representativeContribution =
    contributions.find((item) => item.id === nodeRow.representative_contribution_id) ??
    contributions[0] ??
    null;

  return {
    ...normalizeNodeRow(nodeRow),
    representativeContribution,
    contributions,
    pathEdges: edgeResult.rows.map((row) => ({
      id: row.id,
      regionId: row.region_id,
      fromPlaceNodeId: row.from_place_node_id,
      toPlaceNodeId: row.to_place_node_id,
      edgeType: row.edge_type,
      distanceM: row.distance_m,
      slopeNote: row.slope_note,
      createdAt: row.created_at,
    })),
  };
}

export async function createContribution(input) {
  return withTransaction(async (client) => {
    const nodeCheck = await client.query(
      `SELECT id FROM place_nodes WHERE id = $1`,
      [input.placeNodeId],
    );
    if (!nodeCheck.rows[0]) {
      throw new Error("Place node not found.");
    }

    const insertResult = await client.query(
      `INSERT INTO panorama_contributions (
         id, place_node_id, created_by, capture_type, image_path, thumbnail_path, captured_at,
         lat, lng, heading, pitch, device_meta, quality_score, quality_tags, status
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9, $10, $11, $12::jsonb, $13, $14::jsonb, $15
       )
       RETURNING id, place_node_id, created_by, capture_type, image_path, thumbnail_path, captured_at,
                 lat, lng, heading, pitch, device_meta, quality_score, quality_tags, status, created_at`,
      [
        input.id,
        input.placeNodeId,
        input.createdBy,
        input.captureType,
        input.imagePath,
        input.thumbnailPath,
        input.capturedAt,
        input.lat,
        input.lng,
        input.heading,
        input.pitch,
        JSON.stringify(input.deviceMeta ?? {}),
        input.qualityScore,
        JSON.stringify(input.qualityTags ?? []),
        input.status ?? "active",
      ],
    );

    const contribution = normalizeContributionRow(insertResult.rows[0]);

    const repCheck = await client.query(
      `SELECT representative_contribution_id
       FROM place_nodes
       WHERE id = $1`,
      [input.placeNodeId],
    );

    if (!repCheck.rows[0]?.representative_contribution_id) {
      await client.query(
        `UPDATE place_nodes
         SET representative_contribution_id = $1, updated_at = NOW()
         WHERE id = $2`,
        [contribution.id, input.placeNodeId],
      );
    }

    return contribution;
  });
}

export async function createNode(input) {
  const result = await query(
    `INSERT INTO place_nodes (
       id, region_id, title, description, lat, lng, altitude, heading_hint, tags, created_by
     ) VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10
     )
     RETURNING id, region_id, title, description, lat, lng, altitude, heading_hint, tags,
               representative_contribution_id, created_at, updated_at`,
    [
      input.id,
      input.regionId,
      input.title,
      input.description ?? "",
      input.lat,
      input.lng,
      input.altitude ?? null,
      input.headingHint ?? null,
      JSON.stringify(input.tags ?? []),
      input.createdBy ?? null,
    ],
  );
  return normalizeNodeRow(result.rows[0]);
}

export async function updateNode(nodeId, input) {
  const result = await query(
    `UPDATE place_nodes
     SET title = COALESCE($2, title),
         description = COALESCE($3, description),
         lat = COALESCE($4, lat),
         lng = COALESCE($5, lng),
         altitude = $6,
         heading_hint = $7,
         tags = COALESCE($8::jsonb, tags),
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, region_id, title, description, lat, lng, altitude, heading_hint, tags,
               representative_contribution_id, created_at, updated_at`,
    [
      nodeId,
      input.title ?? null,
      input.description ?? null,
      input.lat ?? null,
      input.lng ?? null,
      input.altitude ?? null,
      input.headingHint ?? null,
      input.tags ? JSON.stringify(input.tags) : null,
    ],
  );
  return result.rows[0] ? normalizeNodeRow(result.rows[0]) : null;
}

export async function voteForContribution(contributionId, userId, value) {
  return withTransaction(async (client) => {
    const contributionResult = await client.query(
      `SELECT id, place_node_id
       FROM panorama_contributions
       WHERE id = $1`,
      [contributionId],
    );
    const contribution = contributionResult.rows[0];
    if (!contribution) {
      throw new Error("Contribution not found.");
    }

    await client.query(
      `INSERT INTO contribution_votes (contribution_id, user_id, value)
       VALUES ($1, $2, $3)
       ON CONFLICT (contribution_id, user_id)
       DO UPDATE SET value = EXCLUDED.value, created_at = NOW()`,
      [contributionId, userId, value],
    );

    return {
      contributionId,
      placeNodeId: contribution.place_node_id,
      value,
    };
  });
}

export async function setRepresentativeContribution(placeNodeId, contributionId) {
  const result = await query(
    `UPDATE place_nodes
     SET representative_contribution_id = $2, updated_at = NOW()
     WHERE id = $1
       AND EXISTS (
         SELECT 1
         FROM panorama_contributions
         WHERE id = $2 AND place_node_id = $1
       )
     RETURNING id, representative_contribution_id`,
    [placeNodeId, contributionId],
  );
  return result.rows[0] ?? null;
}

export async function recommendRepresentativeContribution(placeNodeId) {
  const details = await getNodeById(placeNodeId);
  if (!details || !details.contributions.length) {
    return null;
  }
  const best = [...details.contributions].sort((a, b) => {
    if (b.recommendedScore !== a.recommendedScore) {
      return b.recommendedScore - a.recommendedScore;
    }
    return String(b.createdAt).localeCompare(String(a.createdAt));
  })[0];
  await setRepresentativeContribution(placeNodeId, best.id);
  return { placeNodeId, contributionId: best.id, recommendedScore: best.recommendedScore };
}

export async function createJobRecord({
  jobType,
  targetType,
  targetId,
  threadId = null,
  status = "queued",
  resultJson = null,
}) {
  const result = await query(
    `INSERT INTO codex_jobs (job_type, target_type, target_id, thread_id, status, result_json)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     RETURNING id, job_type, target_type, target_id, thread_id, status, result_json, created_at, updated_at`,
    [
      jobType,
      targetType,
      targetId,
      threadId,
      status,
      resultJson ? JSON.stringify(resultJson) : null,
    ],
  );
  return result.rows[0];
}

export async function updateJobRecord(jobId, { status, threadId = null, resultJson = null }) {
  const result = await query(
    `UPDATE codex_jobs
     SET status = COALESCE($2, status),
         thread_id = COALESCE($3, thread_id),
         result_json = COALESCE($4::jsonb, result_json),
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, job_type, target_type, target_id, thread_id, status, result_json, created_at, updated_at`,
    [jobId, status ?? null, threadId, resultJson ? JSON.stringify(resultJson) : null],
  );
  return result.rows[0] ?? null;
}

export async function listDuplicateCandidates(regionId, excludeNodeId, originLat, originLng) {
  const result = await query(
    `SELECT id, region_id, title, description, lat, lng, altitude, heading_hint, tags,
            representative_contribution_id, created_at, updated_at,
            ((lat - $3) * (lat - $3) + (lng - $4) * (lng - $4)) AS distance_score
     FROM place_nodes
     WHERE region_id = $1
       AND id <> $2
     ORDER BY distance_score ASC, updated_at DESC
     LIMIT 8`,
    [regionId, excludeNodeId, originLat, originLng],
  );
  return result.rows.map(normalizeNodeRow);
}

export async function recordMergeProposal({
  sourceNodeId,
  targetNodeId,
  confidence = null,
  summary,
  reason,
  checklist = [],
  createdBy = null,
}) {
  const job = await createJobRecord({
    jobType: "merge_proposal",
    targetType: "place_node",
    targetId: sourceNodeId,
    status: "proposed",
    resultJson: {
      sourceNodeId,
      targetNodeId,
      confidence,
      summary,
      reason,
      checklist,
      createdBy,
    },
  });
  return job;
}

export async function listMergeProposals() {
  const result = await query(
    `SELECT id, job_type, target_type, target_id, thread_id, status, result_json, created_at, updated_at
     FROM codex_jobs
     WHERE job_type = 'merge_proposal'
     ORDER BY id DESC`,
  );
  return result.rows;
}

export async function getMergeProposalById(jobId) {
  const result = await query(
    `SELECT id, job_type, target_type, target_id, thread_id, status, result_json, created_at, updated_at
     FROM codex_jobs
     WHERE id = $1
       AND job_type = 'merge_proposal'`,
    [jobId],
  );
  return result.rows[0] ?? null;
}

export async function findLatestMergeProposal(sourceNodeId, targetNodeId) {
  const result = await query(
    `SELECT id, job_type, target_type, target_id, thread_id, status, result_json, created_at, updated_at
     FROM codex_jobs
     WHERE job_type = 'merge_proposal'
       AND result_json->>'sourceNodeId' = $1
       AND result_json->>'targetNodeId' = $2
     ORDER BY id DESC
     LIMIT 1`,
    [sourceNodeId, targetNodeId],
  );
  return result.rows[0] ?? null;
}

export async function updateMergeProposalStatus(jobId, status, patch = {}) {
  const existing = await getMergeProposalById(jobId);
  if (!existing) return null;
  const nextResultJson = {
    ...(existing.result_json ?? {}),
    ...patch,
  };
  return updateJobRecord(jobId, {
    status,
    resultJson: nextResultJson,
  });
}

export async function previewNodeMerge(sourceNodeId, targetNodeId) {
  const source = await getNodeById(sourceNodeId);
  const target = await getNodeById(targetNodeId);

  if (!source || !target) {
    throw new Error("Source or target node not found.");
  }
  if (source.id === target.id) {
    throw new Error("Source and target must be different nodes.");
  }
  if (source.regionId !== target.regionId) {
    throw new Error("Merge is only allowed within the same region.");
  }

  const mergedTags = [...new Set([...(target.tags ?? []), ...(source.tags ?? [])])];
  const pathEdgeCountResult = await query(
    `SELECT COUNT(*)::int AS count
     FROM path_edges
     WHERE from_place_node_id = $1 OR to_place_node_id = $1`,
    [sourceNodeId],
  );

  return {
    sourceNodeId,
    targetNodeId,
    sameRegion: true,
    sourceContributionCount: source.contributions.length,
    targetContributionCount: target.contributions.length,
    sourcePathEdgeCount: pathEdgeCountResult.rows[0]?.count ?? 0,
    sourceRepresentativeContributionId: source.representativeContribution?.id ?? null,
    targetRepresentativeContributionId: target.representativeContribution?.id ?? null,
    mergedTags,
    suggestedDescription:
      target.description?.trim() ||
      source.description?.trim() ||
      "",
  };
}

export async function executeNodeMerge({
  sourceNodeId,
  targetNodeId,
  mergedDescription = null,
  mergedTags = null,
  representativeContributionId = null,
  confirmedSourceNodeId,
}) {
  if (confirmedSourceNodeId !== sourceNodeId) {
    throw new Error("confirmedSourceNodeId must match sourceNodeId.");
  }

  return withTransaction(async (client) => {
    const sourceResult = await client.query(
      `SELECT id, region_id, title, description, tags, representative_contribution_id
       FROM place_nodes
       WHERE id = $1`,
      [sourceNodeId],
    );
    const targetResult = await client.query(
      `SELECT id, region_id, title, description, tags, representative_contribution_id
       FROM place_nodes
       WHERE id = $1`,
      [targetNodeId],
    );

    const source = sourceResult.rows[0];
    const target = targetResult.rows[0];
    if (!source || !target) {
      throw new Error("Source or target node not found.");
    }
    if (source.id === target.id) {
      throw new Error("Source and target must be different nodes.");
    }
    if (source.region_id !== target.region_id) {
      throw new Error("Merge is only allowed within the same region.");
    }

    await client.query(
      `UPDATE panorama_contributions
       SET place_node_id = $2
       WHERE place_node_id = $1`,
      [sourceNodeId, targetNodeId],
    );

    await client.query(
      `UPDATE path_edges
       SET from_place_node_id = $2
       WHERE from_place_node_id = $1`,
      [sourceNodeId, targetNodeId],
    );
    await client.query(
      `UPDATE path_edges
       SET to_place_node_id = $2
       WHERE to_place_node_id = $1`,
      [sourceNodeId, targetNodeId],
    );
    await client.query(
      `DELETE FROM path_edges
       WHERE from_place_node_id = to_place_node_id`,
    );

    const nextTags = Array.isArray(mergedTags)
      ? mergedTags
      : [...new Set([...(target.tags ?? []), ...(source.tags ?? [])])];
    const nextDescription =
      mergedDescription ?? target.description ?? source.description ?? "";
    const nextRepresentativeContributionId =
      representativeContributionId ??
      target.representative_contribution_id ??
      source.representative_contribution_id ??
      null;

    await client.query(
      `UPDATE place_nodes
       SET description = $2,
           tags = $3::jsonb,
           representative_contribution_id = $4,
           updated_at = NOW()
       WHERE id = $1`,
      [
        targetNodeId,
        nextDescription,
        JSON.stringify(nextTags),
        nextRepresentativeContributionId,
      ],
    );

    await client.query(
      `INSERT INTO place_edits (place_node_id, edit_type, before_json, after_json, diff_summary)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5)`,
      [
        targetNodeId,
        "merge_target_update",
        JSON.stringify({
          sourceNodeId,
          targetNodeId,
          targetDescription: target.description,
          targetTags: target.tags ?? [],
        }),
        JSON.stringify({
          mergedDescription: nextDescription,
          mergedTags: nextTags,
          representativeContributionId: nextRepresentativeContributionId,
        }),
        `Merged source node ${sourceNodeId} into target node ${targetNodeId}.`,
      ],
    );

    await client.query(
      `DELETE FROM place_nodes
       WHERE id = $1`,
      [sourceNodeId],
    );

    return {
      sourceNodeId,
      targetNodeId,
      mergedDescription: nextDescription,
      mergedTags: nextTags,
      representativeContributionId: nextRepresentativeContributionId,
    };
  });
}
