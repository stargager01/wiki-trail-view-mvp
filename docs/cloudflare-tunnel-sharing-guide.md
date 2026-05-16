# Cloudflare Tunnel 공유 가이드

## 목적

이 문서는 **집 PC에서 실행 중인 Wiki Trail View**를 지인들에게 안전하게 공유하는 가장 빠른 방법을 정리합니다.

현재 프로젝트 단계에서는 **Cloudflare Tunnel**이 가장 현실적인 데모 방식입니다.

공식 참고:

- Cloudflare Tunnel: https://developers.cloudflare.com/tunnel/
- Local preview with Tunnel: https://developers.cloudflare.com/pages/how-to/preview-with-cloudflare-tunnel/

## 왜 이 방법을 추천하는가

- 공유기 공인 IP가 없어도 가능
- 포트포워딩 없이 가능
- HTTPS 주소 제공 가능
- 집 네트워크를 직접 외부에 열지 않아도 됨

## 전제

로컬 앱이 먼저 떠 있어야 합니다.

예:

```powershell
cd D:\2026\0515\wiki-trail-view-mvp
$env:DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:5432/wiki_trail_view'
$env:HOST='0.0.0.0'
$env:PORT='3100'
npm start
```

## 빠른 데모 방식

Cloudflare Quick Tunnel은 가장 빠른 데모용 선택지입니다.

개념:

- 로컬 `http://127.0.0.1:3100`
- `cloudflared`가 외부 HTTPS URL로 연결
- 그 URL을 지인에게 전달

예시 개념 명령:

```powershell
cloudflared tunnel --url http://127.0.0.1:3100
```

실행 후 생성되는 공개 URL을 공유합니다.

## 장점

- 빠름
- 설정 적음
- 외부에서 바로 접속 가능

## 한계

- 데모 / 테스트 용도에 적합
- PC가 켜져 있어야 함
- DB와 업로드 파일이 집 PC에 있음

## 공유 시 체크리스트

1. 앱 서버 기동
2. 모바일 / PC에서 로컬 확인
3. Cloudflare Tunnel 실행
4. 공개 URL 접속 확인
5. 지인에게 URL 전달

## 운영 시 주의

- 관리자 토큰은 절대 공유하지 말 것
- AI API 키가 화면이나 로그에 노출되지 않게 할 것
- 업로드된 테스트 데이터 정리 기준을 둘 것

## 추천 용도

- 초기 피드백 수집
- 지인 대상 데모
- 공개 전 내부 베타 테스트

## 비추천 용도

- 장기 운영
- 다수 사용자 상시 서비스
- 안정적인 공개 서비스
