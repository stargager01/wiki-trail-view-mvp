export const regions = [
  {
    id: "trail-demo",
    name: "Demo Trail Region",
    themeType: "trail",
    bounds: [
      [126.975, 37.565],
      [126.982, 37.565],
      [126.982, 37.57],
      [126.975, 37.57],
    ],
  },
];

export const nodes = [
  {
    id: "node-001",
    regionId: "trail-demo",
    title: "Trail Entrance",
    description:
      "Starting point for the demo trail. Users can refine the overview, footing notes, and access instructions over time.",
    lat: 37.5665,
    lng: 126.978,
    tags: ["trail", "entrance", "stairs-nearby"],
    representativeContributionId: "contrib-001",
  },
  {
    id: "node-002",
    regionId: "trail-demo",
    title: "Ridge Viewpoint",
    description:
      "Open ridge segment with a wider panorama. Good candidate for multiple seasonal representative views.",
    lat: 37.5684,
    lng: 126.9799,
    tags: ["trail", "viewpoint", "windy"],
    representativeContributionId: "contrib-002",
  },
];

export const contributions = [
  {
    id: "contrib-001",
    placeNodeId: "node-001",
    heading: 120,
    qualityScore: 0.83,
    imageUrl: "https://placehold.co/1200x800/png?text=Trail+Entrance+Panorama",
    qualityTags: ["clear", "good-lighting"],
    createdAt: "2026-05-16T10:00:00Z",
  },
  {
    id: "contrib-002",
    placeNodeId: "node-002",
    heading: 210,
    qualityScore: 0.91,
    imageUrl: "https://placehold.co/1200x800/png?text=Ridge+Viewpoint+Panorama",
    qualityTags: ["clear", "wide-view"],
    createdAt: "2026-05-16T11:15:00Z",
  },
];

export const pathEdges = [
  {
    id: "edge-001",
    regionId: "trail-demo",
    fromPlaceNodeId: "node-001",
    toPlaceNodeId: "node-002",
    edgeType: "trail",
    distanceM: 240,
  },
];
