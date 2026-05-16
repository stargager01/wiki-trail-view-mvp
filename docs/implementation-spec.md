# Wiki Trail View MVP 상세 설계

## 1. 목표

내부 베타 환경에서, 특정 테마 지역의 보행길/산길 노드에 대해 사용자가 파노라마를 업로드하거나 촬영 메타데이터를 기록하고, 지도 위에서 대표뷰와 설명을 위키처럼 보완할 수 있는 웹앱을 만든다.

Codex CLI는 실시간 뷰 렌더링 엔진이 아니라 다음 보조 작업에 사용한다.

- 장소 설명 초안 생성
- 태그 추천
- 중복 노드 후보 탐지
- 편집 이력 요약

## 2. 폴더 구조

```text
wiki-trail-view-mvp/
  docs/
    implementation-spec.md
    api-contract.md
  db/
    schema.sql
  public/
    index.html
    styles.css
    app.js
  src/
    server.mjs
    lib/
      codex_adapter.mjs
      mock_data.mjs
```

## 3. 런타임 구조

### 프론트엔드

- 모바일 우선 단일 페이지
- 지도 영역 + 장소 상세 패널
- 향후 MapLibre와 360 뷰어 연결

### 백엔드

- Node.js HTTP 서버
- PostgreSQL 연결 예정
- Codex CLI 어댑터 호출 레이어 분리
- 이미지/썸네일 저장소 분리 예정

### Codex CLI 연동

- `codex exec --json --output-schema`
- 각 작업은 독립된 short-lived process
- `thread_id`, raw events, normalized result 저장

## 4. 데이터 흐름

### 노드 조회

1. 클라이언트가 지역 목록 조회
2. 특정 지역 노드 조회
3. 지도에 노드 마커 렌더
4. 노드 클릭 시 상세 정보 조회

### 기여 생성

1. 사용자가 업로드 또는 촬영 메타데이터 제출
2. 서버가 이미지 저장/검증
3. `panorama_contributions` 생성
4. 대표뷰 점수 갱신
5. 필요 시 Codex 잡 생성
6. 설명/태그 추천 결과 저장

## 5. MVP 구현 범위

### 포함

- 내부 베타 로그인 전제 구조
- 지역/노드/기여 도메인 모델
- 지도형 탐색 UI 골격
- 장소 상세/대표뷰 패널
- 대표뷰 점수 규칙 정의
- Codex helper job contract

### 제외

- 자동 파노라마 합성
- 완전한 실시간 촬영 파이프라인
- 전국 단위 운영
- 공개 서비스용 moderation

## 6. 대표뷰 점수 규칙

초기 규칙 기반 점수:

- 최신 업로드 가점
- 추천 수 가점
- 수동 위치 보정 가점
- 수동 방향 보정 가점
- 낮은 품질 태그 감점
- 고해상도 가점

대표뷰는 자동 추천하되, 운영자는 수동 지정 가능하다.

## 7. 구현 우선순위

1. DB 스키마와 API read path
2. 지도/노드/상세 패널
3. 기여 생성 경로
4. 대표뷰 점수 계산
5. Codex helper jobs
