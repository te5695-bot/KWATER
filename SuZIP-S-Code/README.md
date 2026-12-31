# 水ZIP · Water Living Check (S-Code / GitHub 인수인계)

두 버전을 같은 프로젝트에서 실행하며, 최신 3D 물줄기 체험 재생 버튼을 화면 상단에 배치했습니다.

## 1. S-Code / VS Code에서 실행

1. ZIP 압축을 해제합니다.
2. **SuZIP-S-Code 폴더 자체**를 S-Code 또는 VS Code에서 엽니다.
3. Node.js 20.12 이상이 필요합니다. 런타임에는 추가 npm 패키지 설치가 필요 없습니다.
4. 터미널에서 `npm start`를 실행합니다. (`prestart`가 같은 저장소의 `water-living-check-national/app/data/`에서 파일당 5MB 제한으로 빠진 큰 공개데이터 12개를 자동 복사합니다. 직접 실행: `npm run setup`)
5. 브라우저에서 http://localhost:8000 을 엽니다.

- 주거 비교형: http://localhost:8000/
- 공공성 강화형: http://localhost:8000/public-interest.html
- 평가 기준 및 한계: http://localhost:8000/limitations.html
- 테스트: `npm test`

## 2. 공개 API 인증키 (선택)

기존 배포 환경의 실사용 인증키는 이 파일에 들어있지 않습니다. 인증키 없이도 기존 정적 공개자료 검색/등급 추정, 가상 3D 체험 등을 사용 가능합니다. 실시간 조회에는 서버 환경변수가 필요합니다.

- `.env.example`을 `.env`로 복사하고 승인된 서비스의 키를 작성합니다.
- DATA_GO_KR_API_KEY: 공공데이터포털 인증키(Encoding/Decoding 중 어느 것을 넣어도 서버가 한 번 디코딩해 사용). 한국수자원공사 시설 압력 API(15058037, `B500001/rwis/waterPressure_1`)로 `/api/kwater-pressure` 실시간 조회에 쓰입니다.
- KAPT_API_KEY, BUILDING_API_KEY, KWATER_API_KEY: 서비스별 별도 키가 있을 때만 설정.
- VWORLD_API_KEY: 브이월드 개발키. 로컬이나 새 배포 도메인은 해당 키의 허용 도메인과 일치해야 합니다.
- .env와 실제 인증키는 절대로 GitHub에 올리지 않습니다. .gitignore에 제외되어 있습니다.
- 다른 호스팅(Node 서버·Cloudflare Worker 등)에서는 `.env` 대신 플랫폼 환경변수 `DATA_GO_KR_API_KEY`(또는 `KWATER_API_KEY`)를 설정하면 같은 서버 모듈이 그대로 동작합니다.
- 다른 GitHub 호스팅 주소를 쓸 경우 VWorld에 해당 도메인을 등록해야 할 수 있습니다.

### 서버 없이(정적 호스팅)에서도 압력 표본 보기

`dist/client/data/api-enrichment.js`에는 최근 K-water 시설 압력 표본 스냅샷이 들어 있습니다. 서버 API가 없는 정적 호스팅이나 인증키가 없는 환경에서는 화면이 이 스냅샷을 "공개 스냅샷 · 실시간 조회 아님"으로 표시합니다.

- 스냅샷 갱신: `npm run sync:pressure` (`.env`의 키 사용, 어제 10~11시 창 · 인증키는 파일에 남지 않음)
- 서버 API(`/api/kwater-pressure`)가 살아 있으면 항상 실시간 조회 결과를 우선 사용합니다.

## 3. 배포 (Cloudflare Workers Static Assets) — OAuth 로그인 없이 API 토큰만 사용

`dist/server/index.js`가 원래 Cloudflare Workers용 모듈(`env.ASSETS` 바인딩)이라 설정 파일 하나로 그대로 배포됩니다.
`wrangler.jsonc`가 `dist/client`를 정적 자산으로, `dist/server/index.js`를 Worker로 묶으며 인증키는 Secret으로만 올립니다.
`wrangler login`(OAuth)은 쓰지 않고, 최소 권한 API 토큰으로만 인증합니다.

1. Cloudflare 대시보드 → 프로필 → **API Tokens** → Create Token → Custom token
   - Account → **Workers Scripts: Edit**, Account → **Account Settings: Read**
2. `SuZIP-S-Code/.env`에 추가 (`.env`는 `.gitignore` 처리됨, 커밋 금지)
   - `CLOUDFLARE_API_TOKEN=발급받은토큰`
   - (계정이 여러 개면) `CLOUDFLARE_ACCOUNT_ID=계정ID`
3. 배포: `npm run deploy`
   - `.env`의 `DATA_GO_KR_API_KEY`·`KWATER_API_KEY`·`KAPT_API_KEY`·`BUILDING_API_KEY`·`VWORLD_API_KEY`가 값이 있을 때만 Secret으로 동기화됩니다(값은 출력되지 않음).
   - 이어서 `dist/` 최종본을 그대로 업로드하고 `https://suzip-water-living-check.<계정>.workers.dev` 주소를 출력합니다.
4. 배포 없이 검증: `npm run deploy:dry` (설정·번들 확인), `npx wrangler@4.177.0 dev` (로컬 워커 미리보기, 포트 8787 — `.env`를 자동으로 읽음)

- 배포 후 실시간 조회 확인: `https://<배포주소>/api/kwater-pressure` → `"status":"verified_samples"` (키 미설정 시 `"not_configured"`).
- VWorld 지도: 새 도메인(`*.workers.dev`)을 VWorld 개발키의 허용 도메인에 등록해야 지도가 표시됩니다.
- `wrangler.jsonc`의 `assets.html_handling`은 `none`이어야 합니다. 기본값이면 Worker가 `/`를 `/index.html`로 넘길 때 리다이렉트가 반복됩니다.
- `compatibility_date`는 `2026-12-22` 이상이어야 합니다. 서버 모듈의 `fetch(..., {redirect:'error'})`가 그 날짜부터 기본 허용되고, 그 전에는 모든 공공 API 호출이 즉시 TypeError로 실패(`network_or_timeout`)합니다.
- 인증키(Secret)는 `wrangler.jsonc`·`.env`·저장소 어디에도 커밋하지 않습니다.
- GitHub Pages(정적 호스팅)에는 서버 API 경로가 없으므로 실시간 값 대신 저장된 스냅샷만 표시됩니다.

## 4. GitHub에 푸시 (직접 수행)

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

기존 팀 저장소인 경우 먼저 clone하거나 해당 폴더에서 작업 브랜치를 만든 뒤 필요한 파일만 병합하고 검토합니다. 강제 푸시하지 않습니다.

GitHub는 코드 저장소이고, GitHub Pages는 정적 호스팅입니다. Pages에 정적 파일만 올리면 서버 기반 API 경로가 작동하지 않습니다. 모든 API를 포함하려면 Node 서버를 지원하는 호스팅 또는 Worker 배포 환경에서 서버 비밀값을 설정해야 합니다. ZIP에는 기존 사이트의 프로젝트 ID와 Git 이력이 없습니다.

## 프로젝트 구성

- dist/client/: 최신 서비스 화면, 공공데이터, 3D 모델, 지도, 폰트, 두 버전의 진입 페이지. 이 디렉터리가 브라우저에서 로드되는 실제 배포본입니다.
- dist/server/index.js: 인증키를 서버에서 사용하는 공공 API Worker. server.mjs가 로컬 Node 실행 환경에서 연결합니다.
- site-src/: 기존 앱의 편집용 JS/CSS 및 모델 원본. 현재 생산용 배포 번들에는 후속 데이터/화면 수정이 포함되어 있으므로 기존 빌드 스크립트로 무조건 덮어쓰지 마세요.
- scripts/: 공공데이터 보조 처리 및 검증 코드.
- .env.example: 값이 비어 있는 인증키 설정 예시.

## 데이터 해석 유의사항

A–E는 검증된 실제 세대 수압 등급이 아니라 현재 확보된 근거를 이용한 노후 위험 추정입니다. 건물별 수압 또는 유량은 공개 실측/조건부 추론 자료가 있을 때만 수치로 표시합니다. 3D의 등급 모형은 가상 표현입니다. API 응답 불가·정확한 건물 매칭 실패 시 데이터는 임의로 채우지 않습니다. 한국수자원공사의 공식 서비스가 아닌 해커톤 개인 연구 시안입니다.
