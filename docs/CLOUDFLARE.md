# Cloudflare Workers 배포 안내

이 사이트는 **같은 `main` 브랜치**로 Vercel과 Cloudflare Workers 양쪽에서 빌드됩니다.
Cloudflare 쪽은 [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare)
(Next.js를 Workers에서 돌리는 공식 어댑터)를 씁니다. Vercel은 `wrangler.jsonc`,
`open-next.config.ts`, `worker.ts`, `public/_headers`를 쓰지 않으므로 기존 동작이 그대로입니다.

## 구성 요약

| 파일 | 역할 |
|---|---|
| `wrangler.jsonc` | Worker 이름, 바인딩(R2·Durable Object·Images·Assets), 호환성 날짜 |
| `open-next.config.ts` | ISR 캐시(R2)와 재검증 큐(Durable Object) |
| `worker.ts` | OpenNext Worker를 감싸서 `.mp4` Range 요청(206)을 처리함 (Safari/iOS 영상 재생용) |
| `public/_headers` | 정적 파일 캐시 헤더 (`next.config.ts` headers는 Workers 정적 파일에 적용되지 않음) |
| `scripts/generate-reports-data.ts` | `public/reports/*.html`을 빌드할 때 JSON으로 만듦 (Worker에는 파일 시스템이 없음) |
| `.node-version` | Workers Builds용 Node 24 (wrangler는 Node 22.19 이상이 필요) |

## 명령어

```bash
npm ci                # postinstall이 보고서 JSON을 생성
npm run build         # Next 빌드 (Vercel과 같음)
npm run cf:build      # Cloudflare용 빌드 (.open-next/)
npm run cf:preview    # 로컬 Workers 런타임에서 실행 (http://localhost:8787)
npm run cf:deploy     # 빌드 후 Cloudflare에 배포 (로그인 또는 API 토큰 필요)
npm run cf:upload     # 새 버전만 올리고 트래픽은 옮기지 않음 (점진 배포용)
```

로컬 미리보기용 변수는 `.dev.vars`(git 제외)에 넣습니다. 예: `NEXTJS_ENV=development`.

## 처음 한 번 준비

1. R2 버킷 만들기: `npx wrangler r2 bucket create tokamak-landing-page-opennext-cache`
2. Worker 런타임 변수와 시크릿 등록 (대시보드 또는 `npx wrangler secret put <NAME>`)
3. (선택) Workers Builds로 GitHub 저장소를 연결합니다. Build command는 비워 두고,
   Deploy command는 `npm run cf:deploy`로 둡니다. 대시보드의 Worker 이름이
   `wrangler.jsonc`의 `name`(`tokamak-landing-page`)과 같아야 합니다.

## 환경 변수

| 이름 | 용도 | 비밀 | 없으면 |
|---|---|---|---|
| `NEXT_FIREBASE_DATABASE_URL` | 뉴스레터 이메일을 저장할 Firebase Realtime Database 주소 | 비밀로 취급 (쓰기가 열린 DB 주소) | `/api/news-letter`가 500을 반환하고 구독이 실패함 |
| `ALCHEMY_RPC_URL` | 스테이킹·거버넌스 온체인 조회용 이더리움 RPC | 예 (API 키 포함) | 공개 RPC로 대체되며 막히면 `/api/governance-staking`가 500을 반환함. 홈의 Governance 영역은 코드에 박힌 예비 숫자를 조용히 보여 줌 |
| `NEXTJS_ENV` | 로컬 `.dev.vars` 전용 (`development`) | 아니오 | 영향 없음 |

`NEXT_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`,
`_MESSAGING_SENDER_ID`, `_APP_ID`는 더 이상 읽지 않습니다. 뉴스레터를 Firebase REST로 바꿨기 때문입니다.
모두 **런타임** 변수입니다. `NEXT_PUBLIC_*` 빌드 변수는 없습니다.

GitHub Actions 등 외부 CI로 배포할 때만 `CLOUDFLARE_API_TOKEN`과 `CLOUDFLARE_ACCOUNT_ID`가 필요합니다.

## API 토큰 권한 (외부 CI로 배포할 때)

Cloudflare의 "Edit Cloudflare Workers" 템플릿을 기준으로, 한 계정과 해당 zone만 대상으로 하는 토큰을 만듭니다.
- Account: Workers Scripts **Edit**, Workers R2 Storage **Edit** (배포할 때 ISR 캐시를 R2에 올림), Account Settings **Read**
- Zone (tokamak.network): Workers Routes **Edit** (라우트나 커스텀 도메인을 연결할 때만)
- User: User Details Read, Memberships Read (템플릿 기본값)

KV와 D1은 쓰지 않습니다.
출처: https://developers.cloudflare.com/fundamentals/api/reference/template/

## 요금제 메모 (2027-01 공식 문서 기준)

- Worker 크기: 9.5 MiB, gzip 2.4 MiB. 한도 64 MiB를 넉넉히 밑돕니다.
- 무료 요금제의 요청당 CPU 10 ms는 Next.js 서버 렌더링에 빠듯합니다. **Workers Paid($5/월)를 권장**합니다.
- 정적 파일 요청은 무료입니다. 단, `.mp4`는 Range 처리 때문에 Worker를 거치므로 요청 수에 들어갑니다.

## 전환 / 되돌리기

[`docs/CLOUDFLARE-CUTOVER.md`](./CLOUDFLARE-CUTOVER.md)를 보세요.
