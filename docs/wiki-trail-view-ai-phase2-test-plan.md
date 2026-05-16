# Wiki Trail View MVP AI 2차 테스트 계획

## 1. 목적

이 문서는 LLM API가 연결된 상태에서 **AI 보조 기능 3종**을 실제로 검증하기 위한 테스트 계획입니다.

대상 기능:

- `generate-summary`
- `suggest-tags`
- `find-duplicates`

---

## 2. 전제 조건

아래 환경변수가 **같은 PowerShell 세션**에 설정되어 있어야 합니다.

```powershell
cd D:\2026\0515\wiki-trail-view-mvp
$env:DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:5432/wiki_trail_view'
$env:LLM_PROVIDER='openai_compatible'
$env:LLM_MODEL='google/gemma-4-31b-it'
$env:LLM_BASE_URL='https://integrate.api.nvidia.com/v1'
$env:LLM_API_KEY='실제키'
npm start
```

중요:

- `LLM_API_KEY`는 서버를 띄운 **같은 셸**에 있어야 함
- 다른 셸에만 설정되어 있으면 테스트 서버 프로세스에는 전달되지 않음

---

## 3. 테스트 절차

### 시나리오 A. 요약 생성

호출:

- `POST /api/nodes/:id/generate-summary`

확인 항목:

- `ok: true`
- `result.summary` 존재
- `result.warnings` 배열 존재
- `result.confidence` 존재

판정:

- summary가 구조화 JSON으로 반환되면 통과

### 시나리오 B. 태그 추천

호출:

- `POST /api/nodes/:id/suggest-tags`

확인 항목:

- `ok: true`
- `result.suggested_tags` 배열 존재
- `result.remove_tags` 배열 존재
- `result.reason` 존재

판정:

- 추천/제거/사유가 구조화 JSON으로 반환되면 통과

### 시나리오 C. 중복 후보 탐지

호출:

- `POST /api/nodes/:id/find-duplicates`

확인 항목:

- `ok: true`
- `result.duplicates` 배열 존재
- `result.summary` 존재

판정:

- 중복 후보 목록 또는 중복 없음 결과가 구조적으로 반환되면 통과

---

## 4. UI 연동 확인

API 테스트 후 브라우저에서 추가 확인한다.

### 요약 UI

- [ ] AI 요약 생성 버튼이 응답을 표시한다
- [ ] diff 미리보기가 보인다
- [ ] 적용 및 저장이 된다

### 모바일 실측 메모 (2026-05-16)

- 노드 선택은 정상
- AI 요약 버튼 클릭 시 아래 경고가 관찰됨:
  - `지도 경고: AjaxError: Failed to fetch (0): https://tile.openstreetmap.org/...png`

판단:

- 이 경고는 LLM 결과 생성 실패와 동일하지 않을 수 있음
- 지도 타일 네트워크 요청 실패와 AI 호출 결과를 분리해서 기록해야 함

### 태그 UI

- [ ] AI 태그 추천 결과가 보인다
- [ ] diff 미리보기가 보인다
- [ ] 적용 및 저장이 된다

### 중복 후보 UI

- [ ] 후보 목록이 보인다
- [ ] reason이 보인다
- [ ] 이동 버튼이 동작한다
- [ ] 병합 제안 준비로 이어진다

---

## 5. 실패 시 확인할 것

### 요약/태그/중복 모두 실패하면

- `LLM_API_KEY` 설정 여부
- `LLM_BASE_URL` 정확성
- `LLM_MODEL` 이름
- provider 쿼터/timeout

### JSON 형식 실패가 보이면

- 모델 응답의 fence 또는 형식 깨짐 여부
- adapter의 repair 로직 적용 여부

### 지도 경고가 같이 보이면

- OpenStreetMap 타일 fetch 실패인지 확인
- 모바일 네트워크 상태 / 브라우저 캐시 / 타일 서버 일시 응답 실패 가능성 점검
- AI 버튼 클릭 시점과 타일 재요청 시점이 겹쳐 보이는지 확인

### 업로드에서 JPEG 오류가 보이면

- 오류 예:
  - `VipsJpeg: Invalid SOS parameters for sequential JPEG`
- 확인할 것:
  - 문제 파일이 특정 모바일 기기/앱에서 만들어진 JPEG인지
  - 같은 이미지를 PNG로 변환하면 통과하는지
  - 서버 측 sharp/libvips 버전 호환성 이슈인지

---

## 6. 이번 턴 기준 상태

현재 내 프로세스 기준:

- `LLM_API_KEY` 없음
- 따라서 이번 턴에서는 **실제 2차 AI 실측은 미실행**

즉, 지금 가능한 것은:

- 테스트 계획 제공
- UI 체크리스트 제공

실제 검증은 사용자가 키를 넣은 셸에서 서버를 띄운 뒤 이어서 수행하면 된다.
