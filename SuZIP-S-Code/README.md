# 水ZIP · Water Living Check (SuZIP-S-Code 최종본)

수돗물 수압·수질·노후 위험을 확인하는 웹 서비스의 최종본입니다.
`dist/client`(정적 화면)와 `dist/server/index.js`(공공 API 서버 모듈) 두 부분으로 되어 있고,
Cloudflare Workers Static Assets로 배포되어 있습니다.

- **현재 배포 주소**: https://suzip-water-living-check.suzip-water-check.workers.dev
- 주거 비교형 `/` · 공공성 강화형 `/public-interest.html` · 평가 기준 및 한계 `/limitations.html`
- 지도 `/property-map` · 대시보드 `/dashboard` · 3D 체험 `/demo_water_3d.html`

## 1. 로컬 실행

1. **SuZIP-S-Code 폴더 자체**를 S-Code 또는 VS Code에서 엽니다.
2. Node.js 20.12 이상이 필요합니다. 런타임에는 추가 npm 패키지 설치가 필요 없습니다.
3. 터미널에서 `npm start`를 실행합니다. (`prestart`가 같은 저장소의 `water-living-check-national/app/data/`에서 파일당 5MB 제한으로 빠진 큰 공개데이터 12개를 자동 복사합니다. 직접 실행: `npm run setup`)
4. 테스트: `npm test`

- `server.mjs`가 Node HTTP 서버로 `dist/server/index.js`(Worker 모듈)를 감싸 실행합니다. 기본 포트 8000, `PORT`/`HOST` 환경변수로 변경 가능합니다.
- `.env`가 있으면 자동으로 읽습니다. 인증키가 없어도 정적 공개자료 검색·등급 추정·3D 체험은 동작하고, 실시간 API만 `not_configured`로 표시됩니다.
- Cloudflare 런타임과 같은 조건으로 미리보기: `npx wrangler@4.177.0 dev` (포트 8787, `.env` 자동 로드)

## 2. 공개 API 인증키

`.env.example`을 `.env`로 복사하고 승인된 서비스의 키를 작성합니다. `.env`와 실제 인증키는 절대 GitHub에 올리지 않습니다(`.gitignore` 처리됨).

| 변수 | 용도 |
|---|---|
| `DATA_GO_KR_API_KEY` | 공공데이터포털 인증키(Encoding/Decoding 모두 가능, 서버가 한 번 디코딩). 한국수자원공사 시설 압력 API(15058037, `B500001/rwis/waterPressure_1`)로 `/api/kwater-pressure` 조회에 사용 |
| `KWATER_API_KEY` | 시설 압력 전용 키가 따로 있을 때만 설정(없으면 `DATA_GO_KR_API_KEY` 사용) |
| `KAPT_API_KEY`, `BUILDING_API_KEY` | K-apt 단지 정보·건축물대장 증빙 조회용 별도 키(없으면 `DATA_GO_KR_API_KEY` 사용) |
| `VWORLD_API_KEY` | 브이월드 개발키(UUID 형식). 지도 SDK 키로 `/vworld-config.js`에서 브라우저에 전달. 허용 도메인에 `suzip-water-living-check.suzip-water-check.workers.dev` 등록 필요 |
| `API_APT_LIMIT`, `API_BUILDING_LIMIT` | 공공데이터 보조 수집(`scripts/sync-public-api.cjs`) 1회 실행당 호출 건수 제한 |

### 서버 API 경로 (`dist/server/index.js`)

- `GET /api/kwater-pressure` — K-water 시설 수압 표본. 서버에서 10분 캐시, 기관 오류 시 30초 캐시 + 직전 성공값 유지. 키는 서버에서만 사용.
- `GET /api/property-evidence?kind=apt|building&...` — 단지코드/법정동·지번 기반으로 공공데이터 증빙(급수방식, 사용승인일 등) 확인.
- `GET /vworld-config.js` — VWorld 개발키를 `window.SUZIP_VWORLD_KEY`로 전달.

### 서버 없이(정적 호스팅)에서도 압력 표본 보기

`dist/client/data/api-enrichment.js`에 최근 K-water 시설 압력 표본 스냅샷이 들어 있습니다. 서버 API가 없거나 인증키가 없는 환경에서는 이 스냅샷을 "공개 스냅샷 · 실시간 조회 아님"으로 표시하고, 서버 API가 살아 있으면 항상 실시간 조회 결과를 우선 사용합니다.

- 스냅샷 갱신: `npm run sync:pressure` (`.env`의 키 사용, 어제 10~11시 창, 인증키는 파일에 남지 않음)

## 3. 배포 (Cloudflare Workers Static Assets)

`dist/server/index.js`는 원래 Cloudflare Workers용 모듈(`env.ASSETS` 바인딩)이라 코드 수정 없이 그대로 배포됩니다.
`wrangler.jsonc`가 `dist/client`를 정적 자산(228개·약 119MB)으로, `dist/server/index.js`를 Worker로 묶으며 인증키는 Secret으로만 올립니다.

- Worker 이름: `suzip-water-living-check` · workers.dev 서브도메인: `suzip-water-check`
- `wrangler.jsonc` 핵심 설정
  - `assets.binding: "ASSETS"`, `assets.run_worker_first: true` — 모든 요청을 Worker가 먼저 받아 `/` → `/index.html` 같은 기존 라우팅을 유지
  - `assets.html_handling: "none"` — 기본값이면 `/index.html` → `/` 리다이렉트가 반복됨
  - `compatibility_date: "2026-12-31"` — 서버 모듈의 `fetch(..., {redirect:'error'})`는 2026-12-22 이상에서 기본 허용. 날짜가 그보다 이전이면 모든 공공 API 호출이 즉시 TypeError로 실패해 `network_or_timeout`이 됨
- 인증키는 `wrangler.jsonc`가 아니라 Cloudflare Secret(`DATA_GO_KR_API_KEY`, `KWATER_API_KEY`, `KAPT_API_KEY`, `BUILDING_API_KEY`, `VWORLD_API_KEY`)으로 저장됩니다.

### 배포 방법 A — API 토큰 (권장, OAuth/Billing 스코프 없음)

1. Cloudflare 대시보드 → 프로필 → **API Tokens** → Create Token → Custom token
   - Account → **Workers Scripts: Edit**, Account → **Account Settings: Read**
2. `SuZIP-S-Code/.env`에 추가
   - `CLOUDFLARE_API_TOKEN=발급받은토큰`
   - (계정이 여러 개면) `CLOUDFLARE_ACCOUNT_ID=계정ID`
3. `npm run deploy` — `.env`의 API 키를 Secret으로 동기화(값은 출력 안 함)한 뒤 `dist/` 최종본을 업로드합니다.

### 배포 방법 B — OAuth 로그인 (`wrangler login`)

- `npx wrangler@4.177.0 login` 후 `npm run deploy` (토큰이 없으면 저장된 로그인 세션 사용). 최초 1회 이메일 인증이 필요하고, 와이드 스코프 토큰(`billing:write` 포함)이 발급됩니다.
- 현재 배포는 이 방식으로 로그인된 세션을 사용합니다.

### 검증

- 설정·번들만 확인: `npm run deploy:dry`
- 배포 후 실시간 조회 확인: `https://suzip-water-living-check.suzip-water-check.workers.dev/api/kwater-pressure` → `"status":"verified_samples"` (키 미설정 시 `"not_configured"`, 기관 지연 시 `"upstream_error"`)

## 4. GitHub 푸시 / GitHub Pages 주의

새로 생성한 사용자 소유 또는 팀에서 승인한 저장소에만 아래 명령을 실행합니다. 기존 팀 프로젝트를 덮어쓰지 않습니다.

```bash
git init
git add .
git status
git commit -m "SuZIP water living check"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

GitHub Pages는 정적 호스팅이라 `/api/*` 서버 경로가 동작하지 않습니다. 이 저장소 루트의 `.github/workflows/deploy.yml`은 구버전 `water-living-check-national/app`을 Pages로 배포하므로 최종본(`SuZIP-S-Code`) 실시간 API와는 무관합니다. 실시간 조회가 필요하면 Cloudflare 배포를 사용하세요.

## 5. 프로젝트 구성

- `dist/client/` — 브라우저에 로드되는 실제 배포본. 최신 서비스 화면, 공공데이터(`data/`), 3D 모델(`models/`, `*.glb`), 지도(`property-map.*`, `vworld-*`), 폰트, 두 버전 진입 페이지, 3D 체험(`sim3d.js`, `demo_water_3d.html`, `exp/`, `site/`)
- `dist/server/index.js` — 인증키를 서버에서 사용하는 공공 API Worker 모듈. Cloudflare에서 직접 실행되고 `server.mjs`가 로컬 Node 환경에서 연결
- `server.mjs` — 로컬 실행 전용 Node HTTP 어댑터
- `wrangler.jsonc` — Cloudflare 배포 설정
- `site-src/` — 기존 앱의 편집용 JS/CSS 및 모델 원본. 생산용 배포 번들에는 후속 데이터/화면 수정이 포함되어 있으므로 기존 빌드 스크립트로 무조건 덮어쓰지 마세요
- `scripts/` — `deploy-cloudflare.mjs`(배포), `setup-local.cjs`(큰 데이터 복사), `sync-pressure.cjs`(압력 스냅샷 갱신), `sync-public-api.cjs`(공공 API 보조 수집), `build-supply-priority.cjs`, `test-*.cjs`(검증 테스트)
- `.env.example` — 값이 비어 있는 인증키·배포 토큰 설정 예시

## 데이터 해석 유의사항

A–E는 검증된 실제 세대 수압 등급이 아니라 현재 확보된 근거를 이용한 노후 위험 추정입니다. 건물별 수압 또는 유량은 공개 실측/조건부 추론 자료가 있을 때만 수치로 표시합니다. 3D의 등급 모형은 가상 표현입니다. API 응답 불가·정확한 건물 매칭 실패 시 데이터는 임의로 채우지 않습니다. 한국수자원공사의 공식 서비스가 아닌 해커톤 개인 연구 시안입니다.
