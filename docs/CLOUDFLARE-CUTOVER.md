# Vercel → Cloudflare Workers 전환 순서 (apex·www)

**현재 상태 (2027-01-01 확인):**
- `tokamak.network` DNS는 이미 Cloudflare에 있고, apex와 www 모두 Cloudflare 프록시(주황 구름)를 거칩니다.
- www는 Vercel이 응답합니다. apex는 Vercel이 `308`으로 `https://www.tokamak.network/`에 보냅니다.

**원칙:**
- DNS 레코드는 건드리지 않고 **Worker Route**로 트래픽만 넘깁니다. 프록시된 레코드에 Route를 걸면 원래 목적지(Vercel) 대신 Worker가 응답합니다.
- 되돌리기는 Route를 지우는 것 하나로 끝납니다. Vercel 프로젝트는 한 달 동안 그대로 둡니다.
- 참고 문서: https://developers.cloudflare.com/workers/configuration/routing/routes/

## 0. 준비 (운영 영향 없음)

1. R2 버킷을 만들고 런타임 변수를 등록합니다 (`docs/CLOUDFLARE.md` 참고).
2. `npm run cf:deploy`로 배포합니다. 이때는 `*.workers.dev` 주소에서만 열립니다.
3. workers.dev 주소에서 다음을 확인합니다.
   - sitemap의 모든 페이지와 `/reports/*.html`이 200을 반환하는지
   - `/api/price`, `/api/price/candles?range=24h`, `/api/medium`, `/api/governance-staking`이 200을 반환하는지
   - iPhone Safari에서 영상이 재생되는지
   - 뉴스레터는 테스트 주소로 한 번만 구독해 봅니다 (운영 DB에 들어가므로 나중에 삭제).
4. Workers 대시보드 Metrics에서 CPU 시간을 확인합니다. 무료 요금제라면 10 ms 초과가 있는지 봅니다.

## 1. www 전환

1. Workers & Pages → `tokamak-landing-page` → Settings → Domains & Routes에서 Route `www.tokamak.network/*`를 추가합니다 (zone: tokamak.network).
2. 바로 확인합니다.
   - `curl -sI https://www.tokamak.network/`에서 `x-vercel-id` 헤더가 사라졌는지
   - 각 페이지와 API, 모바일 화면이 정상인지
3. 문제가 생기면 → **Route를 삭제합니다.** 몇 초 안에 Vercel로 돌아갑니다.

## 2. apex 전환

apex는 지금 Vercel이 www로 리다이렉트합니다. 같은 동작을 Cloudflare에서 맡습니다.

1. Rules → Redirect Rules에서 규칙을 하나 만듭니다.
   - 조건: Hostname equals `tokamak.network`
   - 동작: Dynamic `concat("https://www.tokamak.network", http.request.uri.path)`, 상태 코드 308, 쿼리 문자열 유지
   - 참고: https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-root-to-www/
2. 확인합니다: `curl -sI https://tokamak.network/about/price` → `308`, `location: https://www.tokamak.network/about/price`
3. 문제가 생기면 → **규칙을 끕니다.** Vercel의 리다이렉트로 돌아갑니다.

## 3. 안정화 (약 한 달)

- Vercel 프로젝트와 도메인 설정은 그대로 둡니다. 되돌릴 곳으로 남겨 두는 것입니다.
- 새 배포는 양쪽에 함께 나갑니다 (같은 `main`).
- 코드 문제로 되돌릴 때:
  - `npx wrangler rollback` 또는 대시보드 Deployments에서 이전 버전을 선택합니다 (최근 100개 버전).
  - 또는 1번과 2번의 되돌리기 방법으로 Vercel에 돌려보냅니다.

## 4. Vercel 정리 (한 달 뒤, 별도 결정)

1. www와 apex DNS 레코드를 Vercel 대상에서 Cloudflare 자리표시 값으로 바꿉니다. 프록시는 켜 둡니다 (`AAAA 100::`).
   또는 Route 대신 Worker **Custom Domain**으로 옮깁니다. 이 경우 기존 CNAME을 먼저 지워야 합니다.
2. Vercel 프로젝트에서 도메인을 떼고 프로젝트를 보관하거나 삭제합니다.
3. 이 단계 뒤에는 "Route 삭제"로 되돌릴 수 없습니다. 반드시 3단계에서 문제가 없음을 확인한 뒤에 진행합니다.
