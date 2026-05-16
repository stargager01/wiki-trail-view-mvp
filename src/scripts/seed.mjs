import { closePool, withTransaction } from "../lib/db.mjs";

async function main() {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO users (id, email, display_name, role)
       VALUES ('00000000-0000-0000-0000-000000000001', $1, $2, $3)
       ON CONFLICT (email) DO NOTHING`,
      ["demo.editor@example.com", "Demo Editor", "admin"],
    );

    await client.query(
      `INSERT INTO regions (id, name, theme_type, bounds_geojson)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (id) DO UPDATE
       SET name = EXCLUDED.name,
           theme_type = EXCLUDED.theme_type,
           bounds_geojson = EXCLUDED.bounds_geojson`,
      [
        "trail-demo",
        "Demo Trail Region",
        "trail",
        JSON.stringify([
          [126.975, 37.565],
          [126.982, 37.565],
          [126.982, 37.57],
          [126.975, 37.57],
        ]),
      ],
    );

    await client.query(
      `INSERT INTO place_nodes (
         id, region_id, title, description, lat, lng, altitude, heading_hint, tags, created_by
       ) VALUES
         ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, '00000000-0000-0000-0000-000000000001'),
         ($10, $11, $12, $13, $14, $15, $16, $17, $18::jsonb, '00000000-0000-0000-0000-000000000001')
       ON CONFLICT (id) DO UPDATE
       SET title = EXCLUDED.title,
           description = EXCLUDED.description,
           lat = EXCLUDED.lat,
           lng = EXCLUDED.lng,
           altitude = EXCLUDED.altitude,
           heading_hint = EXCLUDED.heading_hint,
           tags = EXCLUDED.tags,
           updated_at = NOW()`,
      [
        "node-001",
        "trail-demo",
        "Trail Entrance",
        "Starting point for the demo trail. Users can refine the overview, footing notes, and access instructions over time.",
        37.5665,
        126.978,
        null,
        120,
        JSON.stringify(["trail", "entrance", "stairs-nearby"]),
        "node-002",
        "trail-demo",
        "Ridge Viewpoint",
        "Open ridge segment with a wider panorama. Good candidate for multiple seasonal representative views.",
        37.5684,
        126.9799,
        null,
        210,
        JSON.stringify(["trail", "viewpoint", "windy"]),
      ],
    );

    await client.query(
      `INSERT INTO panorama_contributions (
         id, place_node_id, created_by, capture_type, image_path, thumbnail_path, captured_at,
         lat, lng, heading, pitch, device_meta, quality_score, quality_tags, status
       ) VALUES
         ($1, $2, '00000000-0000-0000-0000-000000000001', $3, $4, $5, NOW(), $6, $7, $8, NULL, '{}'::jsonb, $9, $10::jsonb, 'active'),
         ($11, $12, '00000000-0000-0000-0000-000000000001', $13, $14, $15, NOW(), $16, $17, $18, NULL, '{}'::jsonb, $19, $20::jsonb, 'active')
       ON CONFLICT (id) DO UPDATE
       SET image_path = EXCLUDED.image_path,
           thumbnail_path = EXCLUDED.thumbnail_path,
           lat = EXCLUDED.lat,
           lng = EXCLUDED.lng,
           heading = EXCLUDED.heading,
           quality_score = EXCLUDED.quality_score,
           quality_tags = EXCLUDED.quality_tags`,
      [
        "contrib-001",
        "node-001",
        "upload",
        "https://placehold.co/1200x800/png?text=Trail+Entrance+Panorama",
        "https://placehold.co/400x260/png?text=Trail+Entrance",
        37.5665,
        126.978,
        120,
        0.83,
        JSON.stringify(["clear", "good-lighting"]),
        "contrib-002",
        "node-002",
        "upload",
        "https://placehold.co/1200x800/png?text=Ridge+Viewpoint+Panorama",
        "https://placehold.co/400x260/png?text=Ridge+Viewpoint",
        37.5684,
        126.9799,
        210,
        0.91,
        JSON.stringify(["clear", "wide-view"]),
      ],
    );

    await client.query(
      `UPDATE place_nodes
       SET representative_contribution_id = CASE id
         WHEN 'node-001' THEN 'contrib-001'
         WHEN 'node-002' THEN 'contrib-002'
         ELSE representative_contribution_id
       END,
       updated_at = NOW()
       WHERE id IN ('node-001', 'node-002')`,
    );

    await client.query(
      `INSERT INTO path_edges (
         id, region_id, from_place_node_id, to_place_node_id, edge_type, distance_m, slope_note, created_by
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, '00000000-0000-0000-0000-000000000001'
       )
       ON CONFLICT (id) DO UPDATE
       SET distance_m = EXCLUDED.distance_m,
           slope_note = EXCLUDED.slope_note`,
      ["edge-001", "trail-demo", "node-001", "node-002", "trail", 240, "Gentle incline"],
    );
  });

  console.log("Seed data inserted.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
