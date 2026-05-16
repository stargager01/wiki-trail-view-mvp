if (window.__WTV_BOOTSTRAP_STATE) {
  window.__WTV_BOOTSTRAP_STATE.moduleStarted = true;
}

const maplibregl = window.maplibregl;

if (!maplibregl) {
  throw new Error("MapLibre 전역 객체를 찾지 못했습니다. /vendor/maplibre-gl/dist/maplibre-gl.js 로딩을 확인하세요.");
}

const DEMO_USER_ID = "00000000-0000-0000-0000-000000000001";
const EMPTY_SUMMARY_TEXT = "아직 생성된 요약 제안이 없습니다.";
const EMPTY_TAG_TEXT = "아직 생성된 태그 제안이 없습니다.";
const EMPTY_DUPLICATE_TEXT = "아직 생성된 중복 후보 제안이 없습니다.";
const EMPTY_MERGE_TEXT = "아직 준비된 병합 제안이 없습니다.";

const reloadButton = document.querySelector("#reloadButton");
const statusPill = document.querySelector("#statusPill");
const mapStatusLine = document.querySelector("#mapStatusLine");
const mapCanvas = document.querySelector("#mapCanvas");
const nodeEmpty = document.querySelector("#nodeEmpty");
const nodeDetail = document.querySelector("#nodeDetail");
const nodeTitle = document.querySelector("#nodeTitle");
const nodeDescription = document.querySelector("#nodeDescription");
const selectedNodeId = document.querySelector("#selectedNodeId");
const tagList = document.querySelector("#tagList");
const repImage = document.querySelector("#repImage");
const repId = document.querySelector("#repId");
const repHeading = document.querySelector("#repHeading");
const repScore = document.querySelector("#repScore");
const edgeList = document.querySelector("#edgeList");
const contributionList = document.querySelector("#contributionList");

const createNodeForm = document.querySelector("#createNodeForm");
const createTitleInput = document.querySelector("#createTitleInput");
const createDescriptionInput = document.querySelector("#createDescriptionInput");
const createLatInput = document.querySelector("#createLatInput");
const createLngInput = document.querySelector("#createLngInput");
const createHeadingInput = document.querySelector("#createHeadingInput");
const createTagsInput = document.querySelector("#createTagsInput");
const createNodeStatus = document.querySelector("#createNodeStatus");
const draftCoords = document.querySelector("#draftCoords");
const createNodeButton = document.querySelector("#createNodeButton");

const editNodeForm = document.querySelector("#editNodeForm");
const editTitleInput = document.querySelector("#editTitleInput");
const editDescriptionInput = document.querySelector("#editDescriptionInput");
const editLatInput = document.querySelector("#editLatInput");
const editLngInput = document.querySelector("#editLngInput");
const editHeadingInput = document.querySelector("#editHeadingInput");
const editTagsInput = document.querySelector("#editTagsInput");
const editNodeStatus = document.querySelector("#editNodeStatus");
const saveNodeButton = document.querySelector("#saveNodeButton");
const recommendRepButton = document.querySelector("#recommendRepButton");

const uploadForm = document.querySelector("#uploadForm");
const imageInput = document.querySelector("#imageInput");
const latInput = document.querySelector("#latInput");
const lngInput = document.querySelector("#lngInput");
const headingInput = document.querySelector("#headingInput");
const qualityScoreInput = document.querySelector("#qualityScoreInput");
const qualityTagsInput = document.querySelector("#qualityTagsInput");
const uploadStatus = document.querySelector("#uploadStatus");
const submitUploadButton = document.querySelector("#submitUploadButton");
const generateSummaryButton = document.querySelector("#generateSummaryButton");
const suggestTagsButton = document.querySelector("#suggestTagsButton");
const findDuplicatesButton = document.querySelector("#findDuplicatesButton");

const summarySuggestionBox = document.querySelector("#summarySuggestionBox");
const summaryDiffBox = document.querySelector("#summaryDiffBox");
const summaryCurrentText = document.querySelector("#summaryCurrentText");
const summaryProposedText = document.querySelector("#summaryProposedText");
const summaryStatus = document.querySelector("#summaryStatus");
const applySummaryButton = document.querySelector("#applySummaryButton");

const tagSuggestionBox = document.querySelector("#tagSuggestionBox");
const tagDiffBox = document.querySelector("#tagDiffBox");
const tagCurrentText = document.querySelector("#tagCurrentText");
const tagProposedText = document.querySelector("#tagProposedText");
const tagSuggestionStatus = document.querySelector("#tagSuggestionStatus");
const applyTagsButton = document.querySelector("#applyTagsButton");

const duplicateSuggestionBox = document.querySelector("#duplicateSuggestionBox");
const duplicateSuggestionStatus = document.querySelector("#duplicateSuggestionStatus");

const mergeProposalBox = document.querySelector("#mergeProposalBox");
const mergeProposalStatus = document.querySelector("#mergeProposalStatus");
const saveMergeProposalButton = document.querySelector("#saveMergeProposalButton");
const copyMergeProposalButton = document.querySelector("#copyMergeProposalButton");

const reloadAdminButton = document.querySelector("#reloadAdminButton");
const adminMergeTokenInput = document.querySelector("#adminMergeTokenInput");
const adminProposalList = document.querySelector("#adminProposalList");
const adminProposalDetail = document.querySelector("#adminProposalDetail");
const adminPreviewBox = document.querySelector("#adminPreviewBox");
const adminMergeStatus = document.querySelector("#adminMergeStatus");
const adminPreviewButton = document.querySelector("#adminPreviewButton");
const adminExecuteButton = document.querySelector("#adminExecuteButton");
const adminExecuteConfirmBox = document.querySelector("#adminExecuteConfirmBox");
const adminExecuteChecklist = document.querySelector("#adminExecuteChecklist");
const adminExecuteConfirmCheckbox = document.querySelector("#adminExecuteConfirmCheckbox");
const fatalErrorBanner = document.querySelector("#fatalErrorBanner");

let currentRegionId = null;
let currentNodes = [];
let currentEdges = [];
let currentSelectedNodeId = null;
let draftMarker = null;
let map;
let markerRegistry = new Map();
let pendingSummaryText = null;
let pendingTags = null;
let pendingMergeProposal = null;
let mergeProposals = [];
let selectedMergeProposal = null;
let selectedMergePreview = null;
let lastMapWarningMessage = "";

function showFatalError(message) {
  console.error(message);
  if (!fatalErrorBanner) return;
  fatalErrorBanner.hidden = false;
  fatalErrorBanner.textContent = `앱 초기화 실패\n${message}`;
  setStatus("error");
}

function setMapStatus(text, tone = "status-subtle") {
  if (!mapStatusLine) return;
  mapStatusLine.textContent = text;
  mapStatusLine.className = `status-line ${tone}`.trim();
}

function normalizeMapErrorMessage(event) {
  const raw =
    event?.error?.message ??
    (typeof event?.error === "string" ? event.error : "?? ??? ? ??? ??????.");

  if (String(raw).includes("tile.openstreetmap.org")) {
    return "?? ?? ??? ???? ?????. ?? ? ???? ?? ?????.";
  }

  return `?? ??: ${raw}`;
}

function ensureRouteEdgesLayer() {
  if (!map?.isStyleLoaded()) return;
  if (!map.getSource("route-edges")) {
    map.addSource("route-edges", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
  }
  if (!map.getLayer("route-edges-line")) {
    map.addLayer({
      id: "route-edges-line",
      type: "line",
      source: "route-edges",
      paint: { "line-color": "#3ea6ff", "line-width": 4, "line-opacity": 0.85 },
    });
  }
}

function setStatus(text) {
  statusPill.textContent = text;
}

function setLineStatus(element, text, tone = "") {
  element.textContent = text;
  element.className = `status-line ${tone}`.trim();
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { cache: "no-store", ...options });
  const payload = await response.json();
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error ?? `Request failed: ${url}`);
  }
  return payload;
}

function parseTagInput(value) {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinTags(tags) {
  return tags.join(", ");
}

function formatList(items) {
  return items.length ? items.map((item) => `- ${item}`).join("\n") : "(없음)";
}

function resetDiffPreviews() {
  pendingSummaryText = null;
  pendingTags = null;
  summaryDiffBox.hidden = true;
  tagDiffBox.hidden = true;
  summaryCurrentText.textContent = "";
  summaryProposedText.textContent = "";
  tagCurrentText.textContent = "";
  tagProposedText.textContent = "";
}

function resetMergeProposal() {
  pendingMergeProposal = null;
  mergeProposalBox.textContent = EMPTY_MERGE_TEXT;
  setLineStatus(mergeProposalStatus, "대기");
  saveMergeProposalButton.disabled = true;
  copyMergeProposalButton.disabled = true;
}

function resetAdminExecuteConfirmation() {
  adminExecuteConfirmBox.hidden = true;
  adminExecuteChecklist.innerHTML = "";
  adminExecuteConfirmCheckbox.checked = false;
}

function resetAiState() {
  summarySuggestionBox.textContent = EMPTY_SUMMARY_TEXT;
  tagSuggestionBox.textContent = EMPTY_TAG_TEXT;
  duplicateSuggestionBox.textContent = EMPTY_DUPLICATE_TEXT;
  setLineStatus(summaryStatus, "대기");
  setLineStatus(tagSuggestionStatus, "대기");
  setLineStatus(duplicateSuggestionStatus, "대기");
  resetDiffPreviews();
  resetMergeProposal();
  syncApplyButtons();
}

function syncApplyButtons() {
  applySummaryButton.disabled = !pendingSummaryText;
  applyTagsButton.disabled = !Array.isArray(pendingTags);
}

function syncAdminButtons() {
  adminPreviewButton.disabled = !selectedMergeProposal;
  adminExecuteButton.disabled =
    !selectedMergeProposal || !selectedMergePreview || !adminExecuteConfirmCheckbox.checked;
}

function buildTagProposal(result) {
  const currentTags = parseTagInput(editTagsInput.value);
  const removeSet = new Set((result.remove_tags ?? []).map((item) => String(item).trim()));
  const nextSet = new Set(currentTags.filter((tag) => !removeSet.has(tag)));
  for (const tag of result.suggested_tags ?? []) {
    nextSet.add(String(tag).trim());
  }
  return [...nextSet].filter(Boolean);
}

function renderSummaryPreview(currentText, proposedText) {
  summaryCurrentText.textContent = currentText || "(비어 있음)";
  summaryProposedText.textContent = proposedText || "(비어 있음)";
  summaryDiffBox.hidden = false;
}

function renderTagPreview(currentTags, proposedTags) {
  tagCurrentText.textContent = formatList(currentTags);
  tagProposedText.textContent = formatList(proposedTags);
  tagDiffBox.hidden = false;
}

async function persistCurrentNodeEdits(successMessage) {
  if (!currentSelectedNodeId) throw new Error("먼저 노드를 선택하세요.");
  const payload = await fetchJson(`/api/nodes/${currentSelectedNodeId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: editTitleInput.value.trim(),
      description: editDescriptionInput.value.trim(),
      lat: Number(editLatInput.value),
      lng: Number(editLngInput.value),
      headingHint: editHeadingInput.value ? Number(editHeadingInput.value) : null,
      tags: editTagsInput.value,
    }),
  });
  setLineStatus(editNodeStatus, successMessage, "success");
  await loadRegion();
  await loadNode(payload.node.id);
  return payload;
}

function renderMergeProposal(proposal) {
  mergeProposalBox.innerHTML = "";
  const summary = document.createElement("p");
  summary.className = "duplicate-summary";
  summary.textContent = proposal.summary;
  const meta = document.createElement("div");
  meta.className = "merge-meta";
  meta.innerHTML = `
    <div><strong>source</strong><span>${proposal.sourceNodeId}</span></div>
    <div><strong>target</strong><span>${proposal.targetNodeId}</span></div>
    <div><strong>confidence</strong><span>${proposal.confidence ?? "-"}</span></div>
  `;
  const reason = document.createElement("pre");
  reason.className = "merge-reason";
  reason.textContent = proposal.reason;
  const checklist = document.createElement("ul");
  checklist.className = "simple-list";
  for (const item of proposal.checklist) {
    const li = document.createElement("li");
    li.textContent = item;
    checklist.appendChild(li);
  }
  mergeProposalBox.append(summary, meta, reason, checklist);
  saveMergeProposalButton.disabled = false;
  copyMergeProposalButton.disabled = false;
}

function renderAdminProposalList() {
  adminProposalList.innerHTML = "";
  if (!mergeProposals.length) {
    adminProposalList.textContent = "저장된 병합 제안이 없습니다.";
    return;
  }
  for (const proposal of mergeProposals) {
    const data = proposal.result_json ?? {};
    const button = document.createElement("button");
    button.type = "button";
    button.className = `proposal-item secondary${selectedMergeProposal?.id === proposal.id ? " active-proposal" : ""}`;
    button.textContent = `#${proposal.id} [${proposal.status}] ${data.sourceNodeId ?? proposal.target_id} → ${data.targetNodeId ?? "-"}`;
    button.addEventListener("click", () => {
      selectedMergeProposal = proposal;
      selectedMergePreview = null;
      renderAdminProposalList();
      renderAdminProposalDetail();
      adminPreviewBox.textContent = "아직 preview 결과가 없습니다.";
      resetAdminExecuteConfirmation();
      syncAdminButtons();
    });
    adminProposalList.appendChild(button);
  }
}

function renderAdminProposalDetail() {
  if (!selectedMergeProposal) {
    adminProposalDetail.textContent = "제안을 선택하세요.";
    resetAdminExecuteConfirmation();
    return;
  }
  const data = selectedMergeProposal.result_json ?? {};
  adminProposalDetail.textContent = [
    `proposal id: ${selectedMergeProposal.id}`,
    `status: ${selectedMergeProposal.status}`,
    `source: ${data.sourceNodeId ?? "-"}`,
    `target: ${data.targetNodeId ?? "-"}`,
    `confidence: ${data.confidence ?? "-"}`,
    "",
    `summary: ${data.summary ?? ""}`,
    "",
    `reason: ${data.reason ?? ""}`,
    "",
    `last error: ${data.lastError ?? "-"}`,
    "",
    `last execution target: ${data.lastExecution?.targetNodeId ?? "-"}`,
    "",
    "checklist:",
    ...(Array.isArray(data.checklist) ? data.checklist.map((item) => `- ${item}`) : []),
  ].join("\n");
}

function renderAdminPreview(preview) {
  adminPreviewBox.textContent = [
    `source: ${preview.sourceNodeId}`,
    `target: ${preview.targetNodeId}`,
    `sameRegion: ${preview.sameRegion}`,
    `sourceContributionCount: ${preview.sourceContributionCount}`,
    `targetContributionCount: ${preview.targetContributionCount}`,
    `sourcePathEdgeCount: ${preview.sourcePathEdgeCount}`,
    `mergedTags: ${Array.isArray(preview.mergedTags) ? preview.mergedTags.join(", ") : "-"}`,
    `suggestedDescription: ${preview.suggestedDescription ?? ""}`,
  ].join("\n");

  adminExecuteChecklist.innerHTML = "";
  const checks = [
    `source node: ${preview.sourceNodeId}`,
    `target node: ${preview.targetNodeId}`,
    `source contributions 이동: ${preview.sourceContributionCount}개`,
    `source edges 재배선: ${preview.sourcePathEdgeCount}개`,
    `target 최종 태그: ${Array.isArray(preview.mergedTags) ? preview.mergedTags.join(", ") : "-"}`,
    `target 최종 설명 초안: ${preview.suggestedDescription || "(비어 있음)"}`,
  ];
  for (const item of checks) {
    const li = document.createElement("li");
    li.textContent = item;
    adminExecuteChecklist.appendChild(li);
  }
  adminExecuteConfirmCheckbox.checked = false;
  adminExecuteConfirmBox.hidden = false;
}

async function loadMergeProposals() {
  const payload = await fetchJson("/api/merge-proposals");
  mergeProposals = payload.proposals ?? [];
  if (selectedMergeProposal) {
    selectedMergeProposal =
      mergeProposals.find((item) => item.id === selectedMergeProposal.id) ?? null;
  }
  renderAdminProposalList();
  renderAdminProposalDetail();
  if (!selectedMergeProposal) {
    selectedMergePreview = null;
    resetAdminExecuteConfirmation();
  }
  syncAdminButtons();
}

async function createMergeProposalFromDuplicate(item) {
  if (!currentSelectedNodeId) {
    setLineStatus(mergeProposalStatus, "먼저 노드를 선택하세요.", "error");
    return;
  }
  setLineStatus(mergeProposalStatus, "병합 영향 미리보기를 불러오는 중...", "running");
  const previewPayload = await fetchJson("/api/admin/merge-nodes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sourceNodeId: currentSelectedNodeId, targetNodeId: item.node_id }),
  });
  const preview = previewPayload.preview;
  const proposal = {
    sourceNodeId: currentSelectedNodeId,
    targetNodeId: item.node_id,
    confidence: item.score,
    summary: `노드 ${currentSelectedNodeId} 를 ${item.node_id} 에 병합하는 제안입니다.`,
    reason: `${item.reason}

preview
- source contributions: ${preview.sourceContributionCount}
- target contributions: ${preview.targetContributionCount}
- source edges: ${preview.sourcePathEdgeCount}
- merged tags: ${preview.mergedTags.join(", ") || "(없음)"}`,
    checklist: [
      "대표뷰가 어느 쪽이 더 나은지 검토",
      "설명과 태그를 비교해서 손실 없이 통합",
      "기여 이미지가 양쪽에 있으면 representative 재선정",
      "경로(edge) 연결이 끊기지 않도록 병합 후 검수",
    ],
  };
  pendingMergeProposal = proposal;
  renderMergeProposal(proposal);
  setLineStatus(mergeProposalStatus, "병합 제안을 준비했습니다. 검토 후 저장하거나 복사하세요.", "success");
}

function renderDuplicateSuggestion(result) {
  duplicateSuggestionBox.innerHTML = "";
  const summary = document.createElement("p");
  summary.className = "duplicate-summary";
  summary.textContent = result?.summary ?? "중복 후보 분석 결과";
  duplicateSuggestionBox.appendChild(summary);

  const duplicates = Array.isArray(result?.duplicates) ? result.duplicates : [];
  if (!duplicates.length) {
    const empty = document.createElement("p");
    empty.className = "duplicate-empty";
    empty.textContent = "중복 후보 없음";
    duplicateSuggestionBox.appendChild(empty);
    return;
  }

  const list = document.createElement("div");
  list.className = "duplicate-list";
  for (const item of duplicates) {
    const row = document.createElement("div");
    row.className = "duplicate-item";
    const meta = document.createElement("div");
    meta.className = "duplicate-item-meta";
    meta.innerHTML = `<strong>${item.node_id} (score: ${item.score})</strong><p>${item.reason}</p>`;
    const actions = document.createElement("div");
    actions.className = "inline-actions";
    const moveButton = document.createElement("button");
    moveButton.type = "button";
    moveButton.className = "secondary";
    moveButton.textContent = "이 노드로 이동";
    moveButton.addEventListener("click", () => void loadNode(item.node_id, { flyTo: true }));
    const proposeButton = document.createElement("button");
    proposeButton.type = "button";
    proposeButton.className = "secondary";
    proposeButton.textContent = "병합 제안 준비";
    proposeButton.addEventListener("click", () => void createMergeProposalFromDuplicate(item));
    actions.append(moveButton, proposeButton);
    row.append(meta, actions);
    list.appendChild(row);
  }
  duplicateSuggestionBox.appendChild(list);
}

function createMap() {
  map = new maplibregl.Map({
    container: mapCanvas,
    style: {
      version: 8,
      sources: {
        osm: {
          type: "raster",
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        },
      },
      layers: [{ id: "osm", type: "raster", source: "osm" }],
    },
    center: [126.9785, 37.5675],
    zoom: 15,
  });
  map.addControl(new maplibregl.NavigationControl(), "top-right");
  map.on("style.load", () => {
    ensureRouteEdgesLayer();
    renderEdges(currentNodes, currentEdges);
    setMapStatus("?? ??? ?? ??");
  });
  map.on("load", () => {
    ensureRouteEdgesLayer();
    renderEdges(currentNodes, currentEdges);
    setMapStatus("?? ???", "success");
  });
  map.on("error", (event) => {
    const message =
      event?.error?.message ??
      (typeof event?.error === "string" ? event.error : "지도 렌더링 중 오류가 발생했습니다.");
    console.error("MapLibre error:", event);
    setLineStatus(uploadStatus, `지도 경고: ${message}`, "error");
  });
  map.on("click", (event) => setDraftLocation(event.lngLat));
  setMapStatus("?? ?? ?...", "running");
  void loadRegion();
  void loadMergeProposals();
}

function fitMapToNodes(nodes) {
  if (!map || !nodes.length) return;
  const bounds = new maplibregl.LngLatBounds();
  nodes.forEach((node) => bounds.extend([node.lng, node.lat]));
  map.fitBounds(bounds, { padding: 72, maxZoom: 16.5, duration: 600 });
}

function updateSelectedMarkerState() {
  markerRegistry.forEach(({ element }, nodeId) => {
    element.classList.toggle("active", nodeId === currentSelectedNodeId);
  });
}

function createNodeMarkerElement(label, isDraft = false) {
  const element = document.createElement("div");
  element.className = `node-marker${isDraft ? " draft" : ""}`;
  element.innerHTML = `<button class="node-marker-pin" type="button" aria-label="${label}"></button><span class="node-marker-label">${label}</span>`;
  return element;
}

function renderMarkers(nodes) {
  markerRegistry.forEach(({ marker }) => marker.remove());
  markerRegistry = new Map();
  if (!map || !nodes.length) return;
  nodes.forEach((node) => {
    const element = createNodeMarkerElement(node.title);
    element.querySelector("button").addEventListener("click", () => void loadNode(node.id, { flyTo: true }));
    const marker = new maplibregl.Marker({ element, anchor: "bottom" })
      .setLngLat([node.lng, node.lat])
      .addTo(map);
    markerRegistry.set(node.id, { marker, element });
  });
  updateSelectedMarkerState();
  fitMapToNodes(nodes);
}

function renderEdges(nodes, edges) {
  if (!map?.isStyleLoaded()) return;
  const source = map.getSource("route-edges");
  if (!source) return;
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const features = edges
    .map((edge) => {
      const fromNode = nodeById.get(edge.fromPlaceNodeId);
      const toNode = nodeById.get(edge.toPlaceNodeId);
      if (!fromNode || !toNode) return null;
      return {
        type: "Feature",
        properties: edge,
        geometry: {
          type: "LineString",
          coordinates: [[fromNode.lng, fromNode.lat], [toNode.lng, toNode.lat]],
        },
      };
    })
    .filter(Boolean);
  source.setData({ type: "FeatureCollection", features });
}

function setDraftLocation(lngLat) {
  createLatInput.value = lngLat.lat.toFixed(6);
  createLngInput.value = lngLat.lng.toFixed(6);
  draftCoords.textContent = `${lngLat.lat.toFixed(6)}, ${lngLat.lng.toFixed(6)}`;
  if (!draftMarker) {
    const element = createNodeMarkerElement("New node", true);
    draftMarker = new maplibregl.Marker({ element, anchor: "bottom", draggable: true })
      .setLngLat(lngLat)
      .addTo(map);
    draftMarker.on("dragend", () => setDraftLocation(draftMarker.getLngLat()));
    return;
  }
  draftMarker.setLngLat(lngLat);
}

function syncUploadForm(node) {
  latInput.value = String(node.lat ?? "");
  lngInput.value = String(node.lng ?? "");
  headingInput.value = node.headingHint ?? node.representativeContribution?.heading ?? "";
}

function syncEditForm(node) {
  editTitleInput.value = node.title ?? "";
  editDescriptionInput.value = node.description ?? "";
  editLatInput.value = node.lat ?? "";
  editLngInput.value = node.lng ?? "";
  editHeadingInput.value = node.headingHint ?? "";
  editTagsInput.value = joinTags(node.tags ?? []);
}

function createContributionCard(contribution, representativeId) {
  const card = document.createElement("article");
  card.className = `contribution-card${contribution.id === representativeId ? " representative" : ""}`;
  card.innerHTML = `
    <img src="${contribution.thumbnailPath ?? contribution.imageUrl}" alt="${contribution.id}" />
    <div class="contribution-meta">
      <strong>${contribution.id}</strong>
      <span>heading: ${contribution.heading ?? "-"}°</span>
      <span>quality: ${contribution.qualityScore ?? "-"}</span>
      <span>votes: ${contribution.voteScore ?? 0} (${contribution.voteCount ?? 0})</span>
      <span>recommended score: ${contribution.recommendedScore ?? 0}</span>
      <span>${contribution.id === representativeId ? "현재 대표뷰" : "보조뷰"}</span>
    </div>
    <div class="contribution-actions">
      <button class="vote-up" type="button">추천 +1</button>
      <button class="vote-down" type="button">비추천 -1</button>
      <button class="secondary set-representative" type="button">대표뷰로 지정</button>
    </div>
  `;
  card.querySelector(".vote-up").addEventListener("click", () => void handleVote(contribution.id, 1));
  card.querySelector(".vote-down").addEventListener("click", () => void handleVote(contribution.id, -1));
  card.querySelector(".set-representative").addEventListener("click", () => void handleSetRepresentative(contribution.id));
  return card;
}

function renderNodeDetail(node) {
  currentSelectedNodeId = node.id;
  updateSelectedMarkerState();
  nodeEmpty.hidden = true;
  nodeDetail.hidden = false;
  nodeTitle.textContent = node.title;
  selectedNodeId.textContent = node.id;
  nodeDescription.textContent = node.description || "설명 없음";
  tagList.innerHTML = "";
  for (const tag of node.tags ?? []) {
    const pill = document.createElement("span");
    pill.className = "tag";
    pill.textContent = tag;
    tagList.appendChild(pill);
  }
  repImage.src =
    node.representativeContribution?.imageUrl ??
    "https://placehold.co/1200x800/png?text=No+Representative+View";
  repId.textContent = node.representativeContribution?.id ?? "-";
  repHeading.textContent =
    node.representativeContribution?.heading != null
      ? `${node.representativeContribution.heading}°`
      : "-";
  repScore.textContent =
    node.representativeContribution?.qualityScore != null
      ? String(node.representativeContribution.qualityScore)
      : "-";
  edgeList.innerHTML = "";
  for (const edge of node.pathEdges ?? []) {
    const li = document.createElement("li");
    li.textContent = `${edge.edgeType} · ${edge.distanceM ?? "-"}m · ${edge.id}`;
    edgeList.appendChild(li);
  }
  contributionList.innerHTML = "";
  for (const contribution of node.contributions ?? []) {
    contributionList.appendChild(
      createContributionCard(contribution, node.representativeContribution?.id),
    );
  }
  syncEditForm(node);
  syncUploadForm(node);
  resetAiState();
}

async function loadNode(nodeId, { flyTo = false } = {}) {
  setStatus("node");
  const payload = await fetchJson(`/api/nodes/${nodeId}`);
  renderNodeDetail(payload.node);
  const node = currentNodes.find((item) => item.id === nodeId);
  if (flyTo && map && node) {
    map.flyTo({
      center: [node.lng, node.lat],
      zoom: Math.max(map.getZoom(), 16.2),
      speed: 0.8,
      essential: true,
    });
  }
  setStatus("ready");
}

async function loadRegion() {
  setStatus("loading");
  const regionPayload = await fetchJson("/api/regions");
  const region = regionPayload.regions[0];
  currentRegionId = region?.id ?? null;
  if (!currentRegionId) {
    currentNodes = [];
    currentEdges = [];
    renderMarkers([]);
    renderEdges([], []);
    setStatus("empty");
    return;
  }
  const [nodesPayload, edgesPayload] = await Promise.all([
    fetchJson(`/api/regions/${currentRegionId}/nodes`),
    fetchJson(`/api/regions/${currentRegionId}/edges`),
  ]);
  currentNodes = nodesPayload.nodes ?? [];
  currentEdges = edgesPayload.edges ?? [];
  renderMarkers(currentNodes);
  renderEdges(currentNodes, currentEdges);
  if (currentSelectedNodeId && currentNodes.some((node) => node.id === currentSelectedNodeId)) {
    await loadNode(currentSelectedNodeId);
  } else if (currentNodes[0]) {
    await loadNode(currentNodes[0].id);
  } else {
    setStatus("empty");
  }
}

async function handleCreateNode(event) {
  event.preventDefault();
  if (!currentRegionId) return setLineStatus(createNodeStatus, "생성할 지역이 없습니다.", "error");
  createNodeButton.disabled = true;
  setLineStatus(createNodeStatus, "노드 생성 중...", "running");
  try {
    const payload = await fetchJson("/api/nodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        regionId: currentRegionId,
        title: createTitleInput.value.trim(),
        description: createDescriptionInput.value.trim(),
        lat: Number(createLatInput.value),
        lng: Number(createLngInput.value),
        headingHint: createHeadingInput.value ? Number(createHeadingInput.value) : null,
        tags: createTagsInput.value,
      }),
    });
    setLineStatus(createNodeStatus, `노드 생성 완료: ${payload.node.id}`, "success");
    createNodeForm.reset();
    draftCoords.textContent = "지도 클릭 대기";
    if (draftMarker) {
      draftMarker.remove();
      draftMarker = null;
    }
    await loadRegion();
    await loadNode(payload.node.id, { flyTo: true });
  } catch (error) {
    setLineStatus(createNodeStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    createNodeButton.disabled = false;
  }
}

async function handleEditNode(event) {
  event.preventDefault();
  if (!currentSelectedNodeId) return setLineStatus(editNodeStatus, "먼저 노드를 선택하세요.", "error");
  saveNodeButton.disabled = true;
  setLineStatus(editNodeStatus, "노드 저장 중...", "running");
  try {
    const payload = await persistCurrentNodeEdits(`노드 저장 완료: ${currentSelectedNodeId}`);
    setLineStatus(editNodeStatus, `노드 저장 완료: ${payload.node.id}`, "success");
  } catch (error) {
    setLineStatus(editNodeStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    saveNodeButton.disabled = false;
  }
}

async function handleUploadSubmit(event) {
  event.preventDefault();
  const file = imageInput.files?.[0];
  const targetNode =
    currentNodes.find((node) => node.id === currentSelectedNodeId) ?? currentNodes[0];
  if (!targetNode) return setLineStatus(uploadStatus, "대상 노드를 먼저 선택하세요.", "error");
  if (!file) return setLineStatus(uploadStatus, "업로드할 이미지를 선택하세요.", "error");

  const formData = new FormData();
  formData.set("image", file);
  formData.set("placeNodeId", targetNode.id);
  formData.set("captureType", "upload");
  formData.set("lat", latInput.value);
  formData.set("lng", lngInput.value);
  formData.set("heading", headingInput.value);
  formData.set("qualityScore", qualityScoreInput.value);
  formData.set("qualityTags", qualityTagsInput.value);

  submitUploadButton.disabled = true;
  setLineStatus(uploadStatus, "업로드와 썸네일 생성 중...", "running");
  try {
    const response = await fetch("/api/contributions", { method: "POST", body: formData });
    const payload = await response.json();
    if (!response.ok || payload.ok === false) throw new Error(payload.error ?? "업로드 실패");
    setLineStatus(uploadStatus, `업로드 완료: ${payload.contribution.id}`, "success");
    imageInput.value = "";
    await loadNode(targetNode.id);
  } catch (error) {
    setLineStatus(uploadStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    submitUploadButton.disabled = false;
  }
}

async function handleVote(contributionId, value) {
  if (!currentSelectedNodeId) return;
  setLineStatus(editNodeStatus, "투표 반영 중...", "running");
  try {
    await fetchJson(`/api/contributions/${contributionId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: DEMO_USER_ID, value }),
    });
    setLineStatus(editNodeStatus, "투표 반영 완료", "success");
    await loadNode(currentSelectedNodeId);
  } catch (error) {
    setLineStatus(editNodeStatus, error instanceof Error ? error.message : String(error), "error");
  }
}

async function handleSetRepresentative(contributionId) {
  if (!currentSelectedNodeId) return;
  setLineStatus(editNodeStatus, "대표뷰 지정 중...", "running");
  try {
    await fetchJson(`/api/nodes/${currentSelectedNodeId}/representative`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contributionId }),
    });
    setLineStatus(editNodeStatus, "대표뷰 지정 완료", "success");
    await loadNode(currentSelectedNodeId);
  } catch (error) {
    setLineStatus(editNodeStatus, error instanceof Error ? error.message : String(error), "error");
  }
}

async function handleRecommendRepresentative() {
  if (!currentSelectedNodeId) return setLineStatus(editNodeStatus, "먼저 노드를 선택하세요.", "error");
  recommendRepButton.disabled = true;
  setLineStatus(editNodeStatus, "대표뷰 자동 추천 적용 중...", "running");
  try {
    await fetchJson(`/api/nodes/${currentSelectedNodeId}/recommend-representative`, { method: "POST" });
    setLineStatus(editNodeStatus, "대표뷰 자동 추천 적용 완료", "success");
    await loadNode(currentSelectedNodeId);
  } catch (error) {
    setLineStatus(editNodeStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    recommendRepButton.disabled = false;
  }
}

async function handleGenerateSummary() {
  if (!currentSelectedNodeId) return setLineStatus(summaryStatus, "먼저 노드를 선택하세요.", "error");
  generateSummaryButton.disabled = true;
  setLineStatus(summaryStatus, "AI 요약 생성 중...", "running");
  try {
    const payload = await fetchJson(`/api/nodes/${currentSelectedNodeId}/generate-summary`, { method: "POST" });
    pendingSummaryText = payload.result?.summary ?? null;
    const warnings =
      Array.isArray(payload.result?.warnings) && payload.result.warnings.length
        ? `\n\n주의:\n- ${payload.result.warnings.join("\n- ")}`
        : "";
    summarySuggestionBox.textContent =
      `${payload.result.summary}${warnings}\n\nconfidence: ${payload.result.confidence}`;
    renderSummaryPreview(editDescriptionInput.value.trim(), pendingSummaryText ?? "");
    setLineStatus(summaryStatus, `요약 생성 완료 · ${payload.provider} · ${payload.model}`, "success");
    syncApplyButtons();
  } catch (error) {
    pendingSummaryText = null;
    summarySuggestionBox.textContent = "요약 생성 실패";
    summaryDiffBox.hidden = true;
    setLineStatus(summaryStatus, error instanceof Error ? error.message : String(error), "error");
    syncApplyButtons();
  } finally {
    generateSummaryButton.disabled = false;
  }
}

async function handleSuggestTags() {
  if (!currentSelectedNodeId) return setLineStatus(tagSuggestionStatus, "먼저 노드를 선택하세요.", "error");
  suggestTagsButton.disabled = true;
  setLineStatus(tagSuggestionStatus, "AI 태그 추천 생성 중...", "running");
  try {
    const payload = await fetchJson(`/api/nodes/${currentSelectedNodeId}/suggest-tags`, { method: "POST" });
    pendingTags = buildTagProposal(payload.result ?? {});
    const suggested =
      payload.result?.suggested_tags?.length
        ? `추천 태그:\n- ${payload.result.suggested_tags.join("\n- ")}`
        : "추천 태그: 없음";
    const remove =
      payload.result?.remove_tags?.length
        ? `\n\n제거 후보:\n- ${payload.result.remove_tags.join("\n- ")}`
        : "\n\n제거 후보: 없음";
    const reason = payload.result?.reason ? `\n\n이유:\n${payload.result.reason}` : "";
    tagSuggestionBox.textContent = `${suggested}${remove}${reason}`;
    renderTagPreview(parseTagInput(editTagsInput.value), pendingTags);
    setLineStatus(tagSuggestionStatus, `태그 추천 완료 · ${payload.provider} · ${payload.model}`, "success");
    syncApplyButtons();
  } catch (error) {
    pendingTags = null;
    tagSuggestionBox.textContent = "태그 추천 생성 실패";
    tagDiffBox.hidden = true;
    setLineStatus(tagSuggestionStatus, error instanceof Error ? error.message : String(error), "error");
    syncApplyButtons();
  } finally {
    suggestTagsButton.disabled = false;
  }
}

async function handleFindDuplicates() {
  if (!currentSelectedNodeId) return setLineStatus(duplicateSuggestionStatus, "먼저 노드를 선택하세요.", "error");
  findDuplicatesButton.disabled = true;
  setLineStatus(duplicateSuggestionStatus, "AI 중복 후보 분석 중...", "running");
  try {
    const payload = await fetchJson(`/api/nodes/${currentSelectedNodeId}/find-duplicates`, { method: "POST" });
    renderDuplicateSuggestion(payload.result ?? null);
    setLineStatus(duplicateSuggestionStatus, `중복 후보 분석 완료 · ${payload.provider} · ${payload.model}`, "success");
  } catch (error) {
    duplicateSuggestionBox.textContent = "중복 후보 분석 실패";
    setLineStatus(duplicateSuggestionStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    findDuplicatesButton.disabled = false;
  }
}

async function handleApplySummary() {
  if (!pendingSummaryText) return setLineStatus(summaryStatus, "적용할 요약 미리보기가 없습니다.", "error");
  applySummaryButton.disabled = true;
  setLineStatus(summaryStatus, "요약 적용 및 저장 중...", "running");
  try {
    editDescriptionInput.value = pendingSummaryText;
    await persistCurrentNodeEdits("AI 요약을 설명에 반영해 저장했습니다.");
    setLineStatus(summaryStatus, "AI 요약을 설명에 반영하고 저장했습니다.", "success");
  } catch (error) {
    setLineStatus(summaryStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    syncApplyButtons();
  }
}

async function handleApplyTags() {
  if (!Array.isArray(pendingTags)) return setLineStatus(tagSuggestionStatus, "적용할 태그 미리보기가 없습니다.", "error");
  applyTagsButton.disabled = true;
  setLineStatus(tagSuggestionStatus, "태그 적용 및 저장 중...", "running");
  try {
    editTagsInput.value = joinTags(pendingTags);
    await persistCurrentNodeEdits("AI 태그 제안을 반영해 저장했습니다.");
    setLineStatus(tagSuggestionStatus, "AI 태그 제안을 반영하고 저장했습니다.", "success");
  } catch (error) {
    setLineStatus(tagSuggestionStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    syncApplyButtons();
  }
}

async function handleCopyMergeProposal() {
  if (!pendingMergeProposal) return setLineStatus(mergeProposalStatus, "복사할 병합 제안이 없습니다.", "error");
  const text = [
    `[Merge Proposal] ${pendingMergeProposal.sourceNodeId} -> ${pendingMergeProposal.targetNodeId}`,
    `confidence: ${pendingMergeProposal.confidence}`,
    `summary: ${pendingMergeProposal.summary}`,
    `reason: ${pendingMergeProposal.reason}`,
    "checklist:",
    ...pendingMergeProposal.checklist.map((item) => `- ${item}`),
  ].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    setLineStatus(mergeProposalStatus, "병합 제안을 클립보드에 복사했습니다.", "success");
  } catch (error) {
    setLineStatus(mergeProposalStatus, error instanceof Error ? error.message : String(error), "error");
  }
}

async function handleSaveMergeProposal() {
  if (!pendingMergeProposal) return setLineStatus(mergeProposalStatus, "저장할 병합 제안이 없습니다.", "error");
  saveMergeProposalButton.disabled = true;
  setLineStatus(mergeProposalStatus, "병합 제안을 저장하는 중...", "running");
  try {
    const payload = await fetchJson("/api/merge-proposals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...pendingMergeProposal, createdBy: DEMO_USER_ID }),
    });
    setLineStatus(mergeProposalStatus, `병합 제안을 저장했습니다. proposal job id: ${payload.proposal.id}`, "success");
    await loadMergeProposals();
  } catch (error) {
    setLineStatus(mergeProposalStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    saveMergeProposalButton.disabled = false;
  }
}

async function handleAdminPreview() {
  if (!selectedMergeProposal) return setLineStatus(adminMergeStatus, "먼저 제안을 선택하세요.", "error");
  const data = selectedMergeProposal.result_json ?? {};
  adminPreviewButton.disabled = true;
  resetAdminExecuteConfirmation();
  setLineStatus(adminMergeStatus, "관리자 preview 실행 중...", "running");
  try {
    const payload = await fetchJson("/api/admin/merge-nodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceNodeId: data.sourceNodeId,
        targetNodeId: data.targetNodeId,
      }),
    });
    selectedMergePreview = payload.preview;
    renderAdminPreview(payload.preview);
    setLineStatus(adminMergeStatus, "관리자 preview 완료", "success");
  } catch (error) {
    setLineStatus(adminMergeStatus, error instanceof Error ? error.message : String(error), "error");
  } finally {
    syncAdminButtons();
  }
}

async function handleAdminExecute() {
  if (!selectedMergeProposal) return setLineStatus(adminMergeStatus, "먼저 제안을 선택하세요.", "error");
  if (!selectedMergePreview) return setLineStatus(adminMergeStatus, "먼저 preview를 실행하세요.", "error");
  if (!adminExecuteConfirmCheckbox.checked) {
    return setLineStatus(adminMergeStatus, "최종 확인 체크를 먼저 선택하세요.", "error");
  }
  const token = adminMergeTokenInput.value.trim();
  if (!token) return setLineStatus(adminMergeStatus, "관리자 Merge 토큰이 필요합니다.", "error");

  const data = selectedMergeProposal.result_json ?? {};
  adminExecuteButton.disabled = true;
  setLineStatus(adminMergeStatus, "관리자 execute 실행 중...", "running");
  try {
    const payload = await fetchJson("/api/admin/merge-nodes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-merge-token": token,
      },
      body: JSON.stringify({
        sourceNodeId: data.sourceNodeId,
        targetNodeId: data.targetNodeId,
        execute: true,
        confirmedSourceNodeId: data.sourceNodeId,
        mergedDescription: selectedMergePreview.suggestedDescription ?? null,
        mergedTags: selectedMergePreview.mergedTags ?? null,
      }),
    });
    selectedMergePreview = payload.preview;
    renderAdminPreview(payload.preview);
    adminExecuteConfirmCheckbox.checked = false;
    setLineStatus(
      adminMergeStatus,
      `관리자 execute 완료: ${payload.result.sourceNodeId} -> ${payload.result.targetNodeId}`,
      "success",
    );
    await loadRegion();
    await loadMergeProposals();
    syncAdminButtons();
  } catch (error) {
    setLineStatus(adminMergeStatus, error instanceof Error ? error.message : String(error), "error");
  }
}

reloadButton.addEventListener("click", () => void loadRegion());
reloadAdminButton.addEventListener("click", () => void loadMergeProposals());
createNodeForm.addEventListener("submit", (event) => void handleCreateNode(event));
editNodeForm.addEventListener("submit", (event) => void handleEditNode(event));
uploadForm.addEventListener("submit", (event) => void handleUploadSubmit(event));
recommendRepButton.addEventListener("click", () => void handleRecommendRepresentative());
generateSummaryButton.addEventListener("click", () => void handleGenerateSummary());
suggestTagsButton.addEventListener("click", () => void handleSuggestTags());
findDuplicatesButton.addEventListener("click", () => void handleFindDuplicates());
applySummaryButton.addEventListener("click", () => void handleApplySummary());
applyTagsButton.addEventListener("click", () => void handleApplyTags());
saveMergeProposalButton.addEventListener("click", () => void handleSaveMergeProposal());
copyMergeProposalButton.addEventListener("click", () => void handleCopyMergeProposal());
adminPreviewButton.addEventListener("click", () => void handleAdminPreview());
adminExecuteButton.addEventListener("click", () => void handleAdminExecute());
adminExecuteConfirmCheckbox.addEventListener("change", syncAdminButtons);

syncApplyButtons();
syncAdminButtons();
resetAdminExecuteConfirmation();
resetMergeProposal();
window.addEventListener("error", (event) => {
  const message = event?.error?.stack ?? event?.message ?? "unknown error";
  showFatalError(message);
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event?.reason;
  const message =
    reason instanceof Error ? reason.stack ?? reason.message : String(reason ?? "unknown rejection");
  showFatalError(message);
});

try {
  createMap();
  if (window.__WTV_BOOTSTRAP_STATE) {
    window.__WTV_BOOTSTRAP_STATE.appReady = true;
  }
} catch (error) {
  showFatalError(error instanceof Error ? error.stack ?? error.message : String(error));
}
