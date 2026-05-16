# Railway 배포 전환 계획

## 목적

이 문서는 Wiki Trail View를 **집 PC 데모 단계**에서 **지속 가능한 웹서비스 형태**로 옮길 때 필요한 작업을 정리합니다.

현재 가장 현실적인 PaaS 후보는 Railway입니다.

공식 참고:

- PostgreSQL: https://docs.railway.com/guides/postgresql
- Volumes: https://docs.railway.com/develop/volumes
- Deployments: https://docs.railway.com/deploy/deployments

## 현재 구조

현재 앱은:

- 서버: Node.js
- DB: PostgreSQL
- 업로드 파일: 로컬 디스크 (`runtime/uploads`)

입니다.

이 구조는 로컬/집 PC에는 맞지만, 클라우드 서비스에는 그대로 두기 어렵습니다.

## 바로 배포 가능한 것

- Node 서버
- PostgreSQL 연결
- 환경변수 기반 실행

## 바로 배포하기 어려운 것

- 업로드 파일 로컬 저장
- 썸네일 파일 로컬 저장
- 배포 인스턴스 교체 시 파일 유실 가능성

## 권장 목표 구조

### 앱 서버

- Railway Node service

### DB

- Railway PostgreSQL

### 업로드 파일

- S3 호환 스토리지 또는 Cloudflare R2

### 정적 접근

- 업로드 URL은 앱 서버 프록시 또는 스토리지 public URL

## 단계별 전환

### 1단계: 앱 서버 + Railway PostgreSQL

목표:

- DB와 앱 서버를 클라우드로 옮김

작업:

- `DATABASE_URL` Railway 값 사용
- migrate / seed 흐름 점검
- production start 명령 정리

### 2단계: 업로드 저장 분리

목표:

- `runtime/uploads` 의존 제거

작업:

- 업로드 인터페이스 추상화
- 로컬 디스크 저장 -> 오브젝트 스토리지 저장으로 교체
- 썸네일 저장 경로도 외부화

### 3단계: 운영 안전장치

작업:

- 관리자 토큰 관리
- 환경변수 분리
- 백업 정책
- 에러 로깅

## 코드에서 바꿔야 할 핵심

### 가장 중요한 변경

현재:

- `src/lib/uploads.mjs`
- 로컬 파일시스템 저장

향후:

- 스토리지 adapter 계층 도입
- 예:
  - local adapter
  - s3/r2 adapter

즉, 업로드 저장만 분리해도 클라우드 배포 난이도가 크게 내려갑니다.

## 추천 순서

1. Cloudflare Tunnel로 외부 데모
2. GitHub 공개 정리
3. Railway + PostgreSQL 배포
4. 업로드 외부 스토리지 전환

## 배포 전 체크리스트

- [ ] `DATABASE_URL` 외부 주입 가능
- [ ] 로컬 경로 하드코딩 제거 검토
- [ ] 업로드 저장소 분리 계획 수립
- [ ] 관리자 토큰 분리
- [ ] README 공개용 정리
