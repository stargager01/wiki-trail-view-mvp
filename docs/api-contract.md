# API Contract

## GET /api/health

```json
{
  "ok": true,
  "service": "wiki-trail-view-mvp",
  "database": "connected",
  "now": "2026-05-16T12:00:00.000Z"
}
```

## GET /api/regions

```json
{
  "ok": true,
  "regions": [
    {
      "id": "trail-demo",
      "name": "Demo Trail Region",
      "themeType": "trail"
    }
  ]
}
```

## GET /api/regions/:id/nodes

```json
{
  "ok": true,
  "regionId": "trail-demo",
  "nodes": [
    {
      "id": "node-001",
      "title": "Trail Entrance",
      "lat": 37.5665,
      "lng": 126.978,
      "representativeContributionId": "contrib-001"
    }
  ]
}
```

## GET /api/nodes/:id

```json
{
  "ok": true,
  "node": {
    "id": "node-001",
    "title": "Trail Entrance",
    "description": "Trail access point with a gentle slope.",
    "tags": ["trail", "entrance"],
    "representativeContribution": {
      "id": "contrib-001",
      "heading": 120,
      "qualityScore": 0.83,
      "imageUrl": "/uploads/contrib-001/original.jpg"
    },
    "contributions": [],
    "pathEdges": []
  }
}
```

## POST /api/nodes

Request:

```json
{
  "regionId": "trail-demo",
  "title": "Forest Fork",
  "description": "Split point where the uphill path diverges.",
  "lat": 37.5672,
  "lng": 126.9792,
  "headingHint": 160,
  "tags": "trail,fork"
}
```

## PATCH /api/nodes/:id

Request:

```json
{
  "title": "Forest Fork Updated",
  "description": "Adjusted after map correction.",
  "lat": 37.56725,
  "lng": 126.97925,
  "headingHint": 172,
  "tags": "trail,fork,updated"
}
```

## POST /api/contributions

Multipart request:

- Content-Type: `multipart/form-data`
- fields:
  - `image` (required file)
  - `placeNodeId`
  - `captureType`
  - `lat`
  - `lng`
  - `heading`
  - `qualityScore`
  - `qualityTags`

Response:

```json
{
  "ok": true,
  "contribution": {
    "id": "contrib-123",
    "placeNodeId": "node-001",
    "captureType": "upload",
    "imagePath": "/uploads/contrib-123/original.png",
    "thumbnailPath": "/uploads/contrib-123/thumbnail.webp"
  }
}
```

## POST /api/contributions/:id/vote

Request:

```json
{
  "userId": "00000000-0000-0000-0000-000000000001",
  "value": 1
}
```

## POST /api/nodes/:id/representative

Request:

```json
{
  "contributionId": "contrib-123"
}
```

## POST /api/nodes/:id/recommend-representative

Response:

```json
{
  "ok": true,
  "recommendation": {
    "placeNodeId": "node-001",
    "contributionId": "contrib-123",
    "recommendedScore": 98.5
  }
}
```

## POST /api/nodes/:id/generate-summary

Response:

```json
{
  "ok": true,
  "jobId": 42,
  "provider": "openai_compatible",
  "model": "google/gemma-4-31b-it",
  "result": {
    "summary": "트레일 시작 지점입니다.",
    "warnings": [],
    "confidence": 0.78
  }
}
```

## POST /api/nodes/:id/suggest-tags

Response:

```json
{
  "ok": true,
  "jobId": 43,
  "provider": "openai_compatible",
  "model": "google/gemma-4-31b-it",
  "result": {
    "suggested_tags": ["trail_entrance", "stairs"],
    "remove_tags": ["trail", "entrance"],
    "reason": "중복되거나 모호한 태그를 정리했습니다."
  }
}
```

## POST /api/nodes/:id/find-duplicates

Response:

```json
{
  "ok": true,
  "jobId": 44,
  "provider": "openai_compatible",
  "model": "google/gemma-4-31b-it",
  "result": {
    "duplicates": [
      {
        "node_id": "node-123",
        "score": 0.84,
        "reason": "좌표와 설명이 매우 유사합니다."
      }
    ],
    "summary": "중복 가능성이 있는 후보가 1개 있습니다."
  }
}
```

## POST /api/merge-proposals

Request:

```json
{
  "sourceNodeId": "node-001",
  "targetNodeId": "node-123",
  "confidence": 0.84,
  "summary": "node-001을 node-123에 병합하는 제안입니다.",
  "reason": "좌표와 설명이 매우 유사합니다.",
  "checklist": [
    "대표뷰 재선정 검토",
    "태그/설명 통합 검토"
  ],
  "createdBy": "00000000-0000-0000-0000-000000000001"
}
```

Response:

```json
{
  "ok": true,
  "proposal": {
    "id": 45,
    "job_type": "merge_proposal",
    "status": "proposed"
  }
}
```

## POST /api/admin/merge-nodes

Preview request:

```json
{
  "sourceNodeId": "node-001",
  "targetNodeId": "node-123"
}
```

Preview response:

```json
{
  "ok": true,
  "mode": "preview",
  "preview": {
    "sourceNodeId": "node-001",
    "targetNodeId": "node-123",
    "sameRegion": true,
    "sourceContributionCount": 2,
    "targetContributionCount": 1,
    "sourcePathEdgeCount": 3,
    "mergedTags": ["trail", "fork"],
    "suggestedDescription": "Merged description draft"
  }
}
```

Execute request:

Required header:

```text
x-admin-merge-token: <ADMIN_MERGE_TOKEN>
```

```json
{
  "sourceNodeId": "node-001",
  "targetNodeId": "node-123",
  "execute": true,
  "confirmedSourceNodeId": "node-001",
  "mergedDescription": "Final merged description",
  "mergedTags": ["trail", "fork", "stairs"],
  "representativeContributionId": "contrib-123"
}
```

Execute response:

```json
{
  "ok": true,
  "mode": "executed",
  "preview": {
    "sourceNodeId": "node-001",
    "targetNodeId": "node-123"
  },
  "result": {
    "sourceNodeId": "node-001",
    "targetNodeId": "node-123",
    "mergedDescription": "Final merged description",
    "mergedTags": ["trail", "fork", "stairs"],
    "representativeContributionId": "contrib-123"
  }
}
```
