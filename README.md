# Wiki Trail View MVP

Wiki Trail View는 **보행길 / 산길 중심의 위키형 스트리트뷰 웹앱**입니다.  
사용자가 지도 위의 특정 지점에 파노라마 이미지를 올리고, 위치와 설명을 보정하고, 대표뷰를 추천하고, 중복 노드를 정리할 수 있도록 설계되어 있습니다.

현재 저장소는 **MVP + 내부 베타 단계** 기준입니다.

## 현재 구현 범위

- PostgreSQL 기반 노드 / 기여 / 경로 데이터 저장
- MapLibre 기반 지도 UI
- 노드 조회 / 생성 / 수정 / 좌표 보정
- 파노라마 이미지 업로드
- 썸네일 생성 및 정적 서빙
- 투표 / 대표뷰 추천 / 수동 대표 지정
- AI 보조 기능
  - `generate-summary`
  - `suggest-tags`
  - `find-duplicates`
- 병합 제안 저장
- 관리자 merge preview / execute
- 모바일 접속 테스트 완료

## 기술 스택

- Node.js
- PostgreSQL
- MapLibre GL JS
- Sharp / libvips
- Cloud LLM API adapter

## 로컬 실행

기본 DB 연결 문자열 예시:

```text
postgresql://postgres:postgres@127.0.0.1:5432/wiki_trail_view
```

PowerShell 예시:

```powershell
cd D:\2026\0515\wiki-trail-view-mvp
$env:DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:5432/wiki_trail_view'
npm run db:migrate
npm run db:seed
npm start
```

접속:

```text
http://127.0.0.1:3100
```

모바일 같은 로컬 네트워크 테스트 시:

```powershell
$env:HOST='0.0.0.0'
$env:PORT='3100'
npm start
```

그 다음 모바일에서:

```text
http://PC-내부-IP:3100
```

## 선택 환경변수

### AI 기능

```powershell
$env:LLM_PROVIDER='openai_compatible'
$env:LLM_MODEL='google/gemma-4-31b-it'
$env:LLM_BASE_URL='https://integrate.api.nvidia.com/v1'
$env:LLM_API_KEY='YOUR_REAL_KEY'
```

### 관리자 병합 실행

```powershell
$env:ADMIN_MERGE_TOKEN='your-admin-token'
```

## 문서

### 테스트 / 운영 문서

- `docs/wiki-trail-view-test-guide.md`
- `docs/wiki-trail-view-ui-manual-checklist.md`
- `docs/wiki-trail-view-ai-phase2-test-plan.md`
- `docs/wiki-trail-view-smoke-test-report-2026-05-16.md`

### 공개 / 배포 문서

- `docs/cloudflare-tunnel-sharing-guide.md`
- `docs/railway-deployment-plan.md`
- `docs/open-source-release-checklist.md`

## 현재 알려진 보완 항목

- OpenStreetMap 타일 fetch 경고를 더 부드럽게 처리할 필요
- 일부 JPEG는 썸네일 생성이 실패할 수 있음
  - 현재는 **원본 업로드는 성공**하고 썸네일만 생략되도록 완화됨
- 완전한 자율 에이전트 오케스트레이터는 아직 별도 구현 대상

## 오픈소스 / 협업

이 저장소는 **Apache License 2.0** 기준으로 공개하는 것을 전제로 정리되어 있습니다.

기여 전에 아래 문서를 먼저 확인하세요.

- `CONTRIBUTING.md`
- `CODE_OF_CONDUCT.md`
- `SECURITY.md`

## 프로젝트 방향

이 프로젝트는 “AI가 모든 것을 대신 결정하는 앱”보다,
**사람이 함께 수정하고 정리하는 위키형 협업 앱**을 우선합니다.

AI는 현재 다음 역할에 한정됩니다.

- 설명 초안 생성
- 태그 추천
- 중복 후보 탐지

핵심 판단과 최종 반영은 사람과 관리자 흐름을 중심으로 유지합니다.
