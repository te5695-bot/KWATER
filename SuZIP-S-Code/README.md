# 水ZIP · Water Living Check

S-Code / VS Code / GitHub 인수인계용 전체 프로젝트 (v1.11.0, 2026-12-31 기준).

현재 배포판의 주거 비교형 및 공공성 강화형, 지도, 전국 아파트 검색·비교, 3D 물줄기, 공개 데이터 기반 급수환경 A–E 추정, 실제 단지 월간 수도사용량 및 12개월 추이, 자료 출처 페이지를 포함합니다.

> 본 프로젝트는 해커톤 연구 시안으로 한국수자원공사 공식 서비스가 아닙니다. 급수환경 등급은 자체 추정 모델이며 실제 개별 세대 수압을 검증한 등급이 아닙니다.
>
> **개인정보·사용자 데이터**: 클라이언트는 사용자 데이터(관심 건물·최근 검색·내 측정 기록·비교함)와 localStorage 사용자 상태를 저장하지 않으며, 어떠한 사용자 정보도 서버로 전송하지 않습니다. 로그인·OAuth·기기 토큰이 없습니다.

## 1. S-Code에서 실행

1. ZIP의 압축을 해제하고 프로젝트 폴더 전체를 S-Code 또는 VS Code에서 엽니다.
2. Node.js 22 LTS 권장(최소 20.12). 별도 런타임 패키지 설치가 필요하지 않습니다.
3. `npm start`를 실행합니다.
4. S-Code가 별도 프리뷰 주소를 제공하면 포트 8000을 연결합니다. 외부 프리뷰용으로 필요할 때만 HOST=0.0.0.0을 설정합니다.

```bash
npm start
npm test
```

개발 환경의 기본 포트는 8000입니다. 포트 충돌 시 PORT 환경변수를 변경합니다.

| 화면 | 경로 |
|---|---|
| 주거 비교형 | / |
| 공공성 강화형 | /public-interest.html |
| 건물 유형별 지도 검색 | /property-map.html |
| 데이터 한계점 | /limitations.html |
| 자료 출처 및 산정 기준 | /sources.html |

## 2. API 연결

실제 인증키는 포함하지 않았습니다. `.env.example`을 `.env`로 복사한 뒤 각 승인된 키를 입력합니다.

Windows PowerShell: `Copy-Item .env.example .env`
macOS/Linux: `cp .env.example .env`

| 서버 환경변수 | 용도 |
|---|---|
| KAPT_ENERGY_API_KEY | 국토교통부 공동주택 에너지 사용 정보(단지별 수도사용량) |
| DATA_GO_KR_API_KEY | 공공데이터포털 공통 디코딩 키 (건물·수압 API 대체 인증용) |
| KAPT_API_KEY | 공동주택 상세 기본정보 |
| BUILDING_API_KEY | 건축물대장 |
| KWATER_API_KEY | K-water 시간 수압 |
| VWORLD_API_KEY | 브이월드 지도. 키는 브라우저 SDK에서 사용되므로 허용 서비스 URL/도메인을 제한합니다. |

실제 수도사용량 API 신청: https://www.data.go.kr/data/15012964/openapi.do

API 호출 경로 예시:
- `/api/apt-water-usage?id=A21074103&month=202610`
- `/api/kwater-pressure`

에너지 API는 단지코드가 정확히 일치하는 실제 응답만 표시합니다. 키가 미설정된 경우 명시적으로 상태를 보여주며 허위 수치로 대체하지 않습니다. 실제 사용량은 공급능력·수압과 분리합니다. API 로그인·승인·트래픽 한도를 준수하세요.

## 3. GitHub 푸시

GitHub에서 **본인 또는 팀의 승인된 새 빈 Repository**를 생성합니다. 초기 README 생성은 선택하지 않는 편이 편리합니다. 로컬 프로젝트 루트 터미널에서:

```bash
git init
git add .
git status
git commit -m "SuZIP v1.11 - real apartment water usage"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
```

YOUR_ACCOUNT와 YOUR_REPOSITORY를 실제 값으로 바꿉니다. GitHub 로그인은 S-Code/VS Code의 GitHub 인증 또는 GitHub CLI를 사용합니다. 토큰을 코드에 넣지 마세요. 별도 팀 저장소를 이미 사용하는 경우 새 브랜치로 병합하고 PR을 생성하세요. 기존 이력을 강제 푸시하지 않습니다.

**주의:** 키를 채운 `.env`, `.dev.vars`는 절대 커밋하지 마세요. `.gitignore`가 보호하지만 이미 추적 중인 파일은 별도로 제거하고 노출된 인증키는 재발급해야 합니다. 공개 저장소에 올리기 전 각 원본 공개 데이터의 라이선스·재배포 조건을 확인하세요.

GitHub Actions에서 push/PR마다 `npm test`가 실행됩니다. GitHub 저장소 주소와 인증 정보는 패키지에 포함하지 않습니다.

## 4. 배포 (선택)

GitHub는 저장소입니다. **GitHub Pages는 정적 사이트이므로 API 프록시를 실행할 수 없습니다.** 실시간 API 기능까지 사용하려면 Node 서버 또는 Cloudflare Workers가 필요합니다.

### Cloudflare Workers (현재 배포 방식)
`dist/server/index.js`는 Cloudflare Workers 모듈(`env.ASSETS` 바인딩)이라 코드 수정 없이 그대로 배포됩니다. `wrangler.jsonc`가 `dist/client`를 정적 자산으로, `dist/server/index.js`를 Worker로 묶으며 인증키는 Secret으로만 올립니다.

- 현재 배포 주소: https://suzip-water-living-check.suzip-water-check.workers.dev
- Worker 이름: `suzip-water-living-check` · workers.dev 서브도메인: `suzip-water-check`
- `npm run deploy` (`scripts/deploy-cloudflare.mjs`) — `.env`의 API 키(`DATA_GO_KR_API_KEY`, `KWATER_API_KEY`, `KAPT_API_KEY`, `BUILDING_API_KEY`, `KAPT_ENERGY_API_KEY`, `VWORLD_API_KEY`)를 Secret으로 동기화(값은 출력 안 함)한 뒤 `dist/` 최종본을 업로드합니다.
- `npm run deploy:dry` — 설정·번들만 확인. 로컬 Worker 미리보기는 `.dev.vars.example`을 `.dev.vars`로 복사한 뒤 `npx wrangler@4.177.0 dev` (또는 `npm start`).

인증 방법 두 가지 중 하나:
1. **API 토큰(권장, Billing 스코프 없음)**: Cloudflare 대시보드 → 프로필 → API Tokens → Create Token → Custom token, 권한 `Account > Workers Scripts: Edit` + `Account > Account Settings: Read`. `.env`에 `CLOUDFLARE_API_TOKEN=...`(계정이 여러 개면 `CLOUDFLARE_ACCOUNT_ID=...`) 추가.
2. **OAuth 로그인**: `npx wrangler@4.177.0 login` 후 `npm run deploy`. 최초 1회 이메일 인증이 필요하고 와이드 스코프 토큰(`billing:write` 포함)이 발급됩니다.

설정 주의:
- `wrangler.jsonc`의 `assets.html_handling`은 `none`이어야 합니다. 기본값이면 Worker가 `/`를 `/index.html`로 넘길 때 리다이렉트가 반복됩니다.
- `compatibility_date`는 `2026-12-22` 이상이어야 합니다. 서버 모듈의 `fetch(..., {redirect:'error'})`가 그 날짜부터 기본 허용되고, 그 전에는 모든 공공 API 호출이 즉시 TypeError로 실패(`network_or_timeout`)합니다.
- Worker 이름을 바꾸면 새 Worker가 생기고 배포 URL·Secret을 다시 만들어야 합니다. 기존 이름을 유지하세요.
- 배포 후 VWorld 개발키 콘솔의 허용 도메인에 배포 주소를 등록해야 지도가 표시됩니다.
- 배포 후 확인: `https://suzip-water-living-check.suzip-water-check.workers.dev/api/kwater-pressure` → `"status":"verified_samples"` (키 미설정 시 `"not_configured"`, 기관 지연 시 `"upstream_error"`).
- `KAPT_ENERGY_API_KEY`(공동주택 에너지 사용 정보 15012964)는 별도 승인 키가 필요하며, 없으면 `/api/apt-water-usage`는 `not_configured`로 표시됩니다.
- 인증키(Secret)는 `wrangler.jsonc`·`.env`·저장소 어디에도 커밋하지 않습니다. GitHub Pages는 정적 호스팅이라 `/api/*`가 동작하지 않습니다.

### Node 서버 호스팅
Node.js 22 이상을 지정하고 실행 명령을 `npm start`로 설정합니다. HOST=0.0.0.0, PORT 및 위의 API 인증키를 호스팅 환경변수로 지정합니다. 브라우저 정적 파일과 API 경로는 동일한 출처에서 제공됩니다.

## 5. 프로젝트 편집 구조

- `dist/client/`: **현재 배포판의 실제 수정 대상**. 이후 업데이트가 반영된 JS/CSS/HTML, 공공데이터와 3D 모델을 보존합니다.
- `dist/client/supply-environment.js`: 등급 추정, 실제 수도사용량 조회, 12개월 그래프.
- `dist/client/supply-grade.css`: 급수환경 UI.
- `dist/client/sources.html`: 자료 출처·산정식.
- `dist/server/index.js`: 서버 API 호출. 인증키는 환경변수로만 참조합니다.
- `server.mjs`: 동일 Worker 모듈을 실행하는 로컬 Node 어댑터.
- `site-src/`: 초기 편집용 JS/CSS와 Blender 원본. 후속 변경사항 전체가 반영된 재빌드 원본이 **아닙니다**. 기존 build.sh로 배포판을 무조건 다시 생성하지 마세요.
- `scripts/`: 데이터 보조처리 및 검증.
- `AGENTS.md`: S-Code 에이전트 인수인계 지침.
- `wrangler.jsonc`: 선택적 Cloudflare 배포 설정.
- `.github/workflows/verify.yml`: GitHub CI 테스트.

최신 기능 및 검증: 실제 단지 월별 수도사용량·세대당 일평균, 12개월 추이와 비교 화면, 자료 미확보 처리, 지역 통계 기반 급수환경 등급, 아파트 검색/유형별 분리. 원본 API 응답의 실제 배포 환경 검증은 기존 사이트에서 수행되었고, 본 인수인계 패키지는 인증키 없는 로컬 환경에서 자동시험을 실행했습니다.

Cloudflare Workers 정적 에셋 설정 참고: https://developers.cloudflare.com/workers/static-assets/binding/
