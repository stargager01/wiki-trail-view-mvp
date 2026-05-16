# Open Source Release Checklist

## 목적

이 문서는 Wiki Trail View 저장소를 GitHub에 공개하고, 다른 사람이 참여 가능한 상태로 만들기 위한 체크리스트입니다.

## 라이선스

권장 라이선스:

- **Apache-2.0**

이유:

- 사용 / 수정 / 배포 허용
- 협업 허들 낮음
- 특허 조항 포함

공식 참고:

- GitHub licensing docs: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository

## 필수 파일

- [x] `README.md`
- [x] `LICENSE`
- [x] `CONTRIBUTING.md`
- [x] `CODE_OF_CONDUCT.md`
- [x] `SECURITY.md`

## 공개 전 확인

- [ ] 실제 API 키 제거
- [ ] 테스트 토큰 제거
- [ ] 개인 경로 / 로컬 경로 노출 최소화
- [ ] 불필요한 `runtime/` 산출물 제거
- [ ] `node_modules/`는 커밋 제외

## GitHub 협업 준비

권장 추가 항목:

- [x] Issue template
- [x] Pull Request template
- [ ] labels 정리
- [x] `good first issue` 문서 초안
- [ ] roadmap 정리

공식 참고:

- CONTRIBUTING docs: https://docs.github.com/articles/setting-guidelines-for-repository-contributors
- Healthy contributions: https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions

## 공개 전략

### 1단계

- 저장소 공개
- README / 스크린샷 / 기본 문서 정리
- 지인 피드백 받기

### 2단계

- issue/PR 기반 협업 시작
- 작은 버그와 문서 기여부터 유도

### 3단계

- 배포 구조 정리
- 업로드 스토리지 분리
- 외부 기여자 온보딩 강화

## 권장 메시지

프로젝트 소개는 이렇게 잡는 것이 좋습니다.

- 보행길 / 산길 중심의 위키형 파노라마 지도
- 사람 중심 편집 + AI 보조
- 지도, 업로드, 대표뷰, 병합 흐름이 포함된 실험적 MVP

## 유지관리자 관점 체크

- [ ] 어떤 PR을 받을지 기준이 있는가
- [ ] 무엇을 당장 안 받을지도 명확한가
- [ ] 보안 제보 경로가 있는가
- [ ] 라이선스 선택 이유를 설명할 수 있는가
