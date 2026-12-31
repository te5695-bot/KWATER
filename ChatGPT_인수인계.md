# ChatGPT 인수인계 — Water Living Check (水ZIP)

> 이 문서 하나만 읽으면 ChatGPT(또는 다른 AI 코딩 에이전트)가 이 프로젝트를 이어서 작업할 수 있게 정리했습니다.
> (S-Code / OpenCode 세션에서 진행한 내용을 ChatGPT에는 대화 기록이 없으므로 여기에 요약해 두었습니다.)

- **저장소**: https://github.com/te5695-bot/KWATER (브랜치 `main`)
- **배포(자동)**: https://te5695-bot.github.io/KWATER/  ← `main` push 시 GitHub Actions(`repo-check` → `deploy-pages`)로 자동 배포
- **로컬 경로**: `C:\Users\kwater\Desktop\인턴실습\water-living-check-national\`
- **기준 커밋**: `c95907b` (2026-12-30)
- **스택**: 프론트 = **esbuild로 번들한 바닐라 JS SPA**(해시 라우팅) + Three.js GLB, 백엔드 = Node 22.5+ `app/server.js`(무의존성), 데이터 = 정적 JSON(`app/data/*.json`)

---

## 0. 30초 요약

"이사 가기 전, 우리 집 물부터 확인하세요" — 아파트 공개데이터(단지·수질·시설 기록)를 보여주고, 물줄기(유량)를 3D/물통 충전 시간으로 비교하는 **소비자 웹서비스**입니다.

- 실행: `cd water-living-check-national` → `npm start` → http://localhost:8080 (또는 `app/index.html` 직접 열기, `file://` 동작)
- **백엔드 API(신규)**: `npm run start:api` → http://localhost:8080/api/v1/health (Fastify 5, 정적 `app/` + `/api/v1/*` 함께 서빙, **공개 읽기 API + 관리자 발행 이력(B11)만 제공** — 사용자 데이터·개인정보를 수집·저장하지 않음, 로그인·기기 토큰 없음)
- 검증: `npm test` → **42 / 42 통과**, `npm run test:api` → **통과**(공개 읽기·관리자 API 계약), `node site-src/tests.mjs` → **통과** (계산 + 상태 마이그레이션)
- 사용자 데이터: 관심 단지·최근 검색·직접 측정 기록은 **브라우저 `localStorage`에만 저장**되며 서버로 전송하지 않습니다. 서버 저장(기기 토큰·측정 기록·관심 단지·최근 검색, 구 P2·B7·B8)은 2026-12-31 제거했습니다.
- 화면은 `app/index.html` (라우트: `#/`, `#/search`, `#/map`, `#/apartment/<단지코드>`, `#/compare`, `#/experience`, `#/quality`, `#/facility`, `#/analysis`, `#/measure`, `#/sources`, `#/favorites`, `#/recent`)
- 고치면 되는 소스: **`site-src/app.js`, `site-src/style.css`, `site-src/data-badges.css`, `site-src/data.js`, `site-src/state.mjs`** → 빌드(`npm run build:site`) → `app/` (§4)

---

## 1. 지금 화면 상태 (최근 사용자 요청 반영분)

| 위치 | 현재 상태 |
|---|---|
| 헤더 로고 | **`水ZIP`** 텍스트 + 집 모양 안에 흰 물방울이 든 SVG (클릭 시 홈) |
| 헤더 메뉴 | **3개만**: `3D 물줄기 체험` · `수질 확인` · `우리 집과 비교` (`아파트 찾기`, `직접 측정` 메뉴는 삭제 — 페이지 자체는 살아 있고 홈 검색창/타일로 진입) |
| 홈 히어로 | 첫 줄 "이사하기 전," 바로 오른쪽에 **마스코트 캐릭터** `app/mascot.png` — 글씨 뒤(z-index:-1)에서 미끄러져 나오는 등장 애니메이션(1초) + 잔잔한 상하 움직임 |
| 홈 카드 2개 | `물이 잘 나올까요?`(샤워기, 기존 `home.png` 스프라이트), `지금 집보다 좋을까요?` → **`app/art-compare.png`**(회색 집 → 파란 집 비교 일러스트) |
| 홈 타일 | **2개**(`수질과 녹물 확인`, `배관과 저수조 관리`) 2열(`.tiles2`) — "현장에서 직접 측정" 타일 삭제 |
| 수질 확인 페이지 | 다른 에이전트(B)가 실제 정수장 수질 데이터 기반으로 개선(커밋 `f6702b3`·`c95907b`) |
| 아직 그대로 | `<title>`과 푸터 문구는 "Water Living Check" (사용자에게 水ZIP으로 바꿀지 물어봤으나 답 없음) |

---

## 2. 연결된 데이터 (S-Code 보유 공개데이터만, 2026-12-30)

| 자료 | 건수 | 상태 배지 |
|---|---|---|
| 아파트 기본정보 (K-apt 공개) | **22,671단지** (16개 시도, 좌표 99.2%) | `공식 기록 확인` |
| 정수장 수질 (K-water 2025년, 시도 평균) | **39곳 / 8개 시도**, 검사 468건 | `지역 참고자료` |
| 수도시설 공개 관리기록 (입찰·계약) | **98,372건 / 16,296단지** | `공식 기록 확인` |
| 국내 사례 추론규칙 | **6개 (R1~R6)** | `근거 기반 추론` |
| 급수방식 / 단지·세대 실측 유량 / 저수조·세대 수질검사 | **0건 (미확보)** | `추가 확인 필요` |

- 데이터 파일: `app/data/{apartments,apartments_index,water_quality,water_supply,maintenance,measurements,inference_rules,coverage}.json` (생성물, 커밋됨; apartments 11MB·maintenance 12MB는 지연 로드)
- **새 자료 넣기**: `data/incoming/` 에 CSV(UTF-8/CP949) 또는 JSON 배열 → `npm run data` → 컬럼 자동 인식·검증·반영, 리포트 `data/review/{validation_report,unmatched}.json`
- 서버 API: `/api/site/apartments`, `/api/site/apartment/:code`, `/api/site/quality?sido=`, `/api/site/rules`, `/api/site/coverage` (`services/*.js`), 기존 `/api/health`, `/api/search`, `/api/apartment/:code` 등도 유지
- **읽기 API v1(`npm run start:api`, `server/src/`)**: `GET /api/v1/health` · `/apartments?q=&sido=&sigg=&limit=&offset=`(DB 있으면 SQLite FTS5, 없으면 JSON 폴백) · `/apartments/index`(22,671단지 경량 색인) · `/apartments/:code`(기본정보·지역수질·급수시설·관리기록 요약·공개 실측 요약) · `/apartments/:code/maintenance`(관리기록 요약·분류별 건수) · `/apartments/:code/measurements?scope=public` · `/quality/regions/:sido` · `/quality/plants`(정수장 월별 상세) · `/rules` · `/coverage` · `/sources`
  - 응답 봉투 `{ data, meta:{ dataVersion, storage:"db"|"json" } }` · 오류 `{ error:{ code, message, details? } }` · 공개 조회 `ETag`+`Cache-Control: public, max-age=300`(일치 시 304) · health `no-store`
  - 결측은 `null` + `status:"UNKNOWN"` 유지(서울 수질 `regional:null`/UNKNOWN, 급수방식 `water_supply_type:null`/UNKNOWN, 공개 실측 `[]`/UNKNOWN). 레이트리밋 분당 60(`RATE_LIMIT_MAX`, health 제외)
  - **사용자 데이터 기능 제거(2026-12-31)**: 서버는 공개 읽기 API와 관리자 발행 이력(B11: `GET /api/v1/admin/data-versions`·`POST /api/v1/admin/publish`, `ADMIN_TOKEN`)만 제공합니다. 익명 기기 토큰(`POST /api/v1/auth/device`, 쿠키 `wlc_device`)·`/api/v1/measurements`·`/api/v1/me/measurements`·`/api/v1/me/favorites`·`/api/v1/me/recent-searches`·측정 표본(`samples`)·`devices`/`measurements`/`favorites`/`recent_searches` 테이블은 제거되었습니다. 로그인·OAuth 없음, 개인정보를 수집·저장하지 않습니다.
  - 쓰기 DB: `db/app.sqlite`(WAL, git 미추적) — `db/migrations/001_data_versions.sql`(`data_versions`만), `npm run migrate`(서버 시작 시 자동 적용). 관심 단지·최근 검색·측정 기록은 브라우저 `localStorage`에만 저장(서버 전송 없음). 읽기 데이터는 B9부터 API 우선(단지 색인·상세·관리기록·정수장 상세·규칙·커버리지) + 정적 JSON 폴백

---

## 3. 폴더·핵심 파일

```
water-living-check-national/
├─ app/                       ← 배포 대상 (GitHub Pages가 이 폴더를 서빙)
│  ├─ index.html              소비자 SPA 셸 (디자인·구조 변경 금지 대상)
│  ├─ app.js / app.css        site-src 빌드 결과물 (직접 수정 X)
│  ├─ server.js               Node 서버 + /api/site/* + SPA 폴백
│  ├─ home.png / bath.png     기존 스프라이트·배경 이미지
│  ├─ mascot.png              홈 히어로 마스코트 (사용자 제공 이미지에서 왼쪽 캐릭터만 크롭)
│  ├─ art-compare.png         홈 "지금 집보다 좋을까요?" 카드 일러스트
│  ├─ data/*.json             연결 데이터 (생성물)
│  ├─ dashboard.html·site/·exp/·vendor/·sim3d.js·models/·shaders/  기존 레거시 보존
│  └─ *.glb                   shower/room/building 모델
├─ site-src/                  ★ 실제 소스 (여기를 수정)
│  ├─ app.js                  화면·라우터·데이터 연결 로직
│  ├─ style.css               전체 스타일 (한 줄 압축형, 끝에 마스코트 규칙 추가됨)
│  ├─ data-badges.css         상태 배지 6색 등
│  ├─ data.js                 정적 JSON 로더(store, initData, loadApartment, loadMaintenance, sidoAvg) + 공개 읽기 API 계층(api.request·loadOnce, 공통 기반 A1)
│  ├─ state.mjs               ★ localStorage['wlc3'] 상태 스키마 v2·기본값·마이그레이션(loadState·migrateState) — 공통 기반 A2. 관심 단지·최근 검색·측정 기록은 브라우저에만 저장
│  ├─ ui.js                   ★ UI 공통 헬퍼(esc·fmt·bdg·BADGE 6종·MSG·kv·link·btn) — 공통 기반 A5
│  ├─ art-compare.svg         art-compare.png 의 원본 SVG
│  ├─ tests.mjs               계산 + 상태 마이그레이션 테스트
│  └─ node_modules/           npm ci 완료(미추적)
├─ scripts/
│  ├─ refresh_data.js         npm run data
│  ├─ smoke_test.js           npm test (42건)
│  └─ make_offline_zip.ps1    오프라인 ZIP 생성 (dist/ → 루트 사본)
├─ services/*.js              아파트·수질·급수·관리·비교·추론 서비스 (API가 사용)
├─ server/src/                ★ 백엔드 API v1 (Fastify 5 + zod)
│  ├─ main.js                 buildApp() export + listen(8080) · 정적 app/ 폴백 · 오류/보안 헤더
│  ├─ config.js · db.js · appDb.js · context.js   env 설정 · 읽기 DB(readOnly) · 쓰기 DB(app.sqlite, WAL, 마이그레이션 자동 적용 — data_versions만) · 공유 ctx
│  ├─ lib/{http,validate,errors,rules}.js  봉투·ETag 304 · zod 검증 · 오류 형식
│  ├─ repo/apartmentsRepo.js  FTS5+LIKE 검색·byCode·관리기록 요약(DB/JSON 동일 정규화)
│  ├─ repo/adminRepo.js       data_versions 발행 이력(B11)
│  └─ routes/{health,apartments,quality,rules,coverage,sources,admin}.js  (사용자 데이터 라우트 auth·measurements·meCollections는 2026-12-31 제거)
├─ db/migrations/001_data_versions.sql  쓰기 DB 스키마(data_versions만 — 사용자 데이터 테이블 없음) · scripts/migrate.js(npm run migrate)
├─ test/helpers.js             API 테스트 공통 헬퍼(공통 기반 A4): buildTestApp·makeReq·tempDir
├─ test/api.v1.test.js · api.b.test.js · api.b9.test.js  npm run test:api (node --test)
├─ scripts/verify_public_measurements.js · backup_app_db.js  npm run verify:measurements(B10) · npm run backup(B12)
├─ docs/백엔드_설계_가이드.md  백엔드 설계 SSOT (§0에 구현 현황·공통 기반 A1~A6·B 서버 계층·엔드포인트·환경변수)
├─ docs/기능추가_체크리스트.md  ★ 새 기능(라우트·마이그레이션·상태·UI·검증·문서) 추가 절차(공통 기반 A6)
├─ docs/운영_배포_가이드.md    운영·배포(HTTPS·env·백업·마이그레이션·공개 실측 검증·관리자 API) (B12)
├─ db/water_living_check.sqlite  읽기 전용 SQLite(60MB, git 미추적 → 없으면 JSON 폴백)
├─ db/app.sqlite              쓰기 DB(관리자 발행 이력 data_versions만, WAL, git 미추적 · 없으면 자동 생성 + 마이그레이션)
├─ data/incoming/README.md    새 자료 투입 규칙·컬럼 예시
├─ docs/                      데이터_연결_명세서.md · 소비자_웹서비스_가이드.md · 데이터_사전.md · 데이터_출처_목록.md · 데이터_확보율_품질_보고서.md · API_연동_설명서.md · AI_추론_3D_시뮬레이션.md · screenshots/
└─ README.md                  프로젝트 README
루트: README.md, 진행상황.md, 인수인계.md(레거시), ChatGPT_인수인계.md(이 문서), water-living-check-national-offline.zip
```

---

## 4. 명령어 치트시트

```powershell
cd C:\Users\kwater\Desktop\인턴실습\water-living-check-national

# 1) 소스 수정 후 빌드 (필수!)
cd site-src
npm run build                      # → dist/app.js, dist/app.css (fonts 포함)
Copy-Item dist\app.js,dist\app.css ..\app\ -Force
Copy-Item dist\fonts\* ..\app\fonts\ -Force
node tests.mjs                     # 21 checks passed
cd ..

# 2) 서버·검증
npm start                          # 기존 서버(app/server.js) http://localhost:8080
npm test                           # 42 / 42
npm run start:api                  # 백엔드 API v1(server/src/main.js) + 정적 app/ 함께 서빙
npm run test:api                   # API 계약 테스트 (node --test test/ — 공개 읽기·관리자 API)
npm run migrate                    # 쓰기 DB(db/app.sqlite, data_versions) 마이그레이션 CLI(서버 시작 시 자동 적용되기도 함)
npm run data                       # data/incoming → app/data/*.json 갱신
node -e "..."                      # 빠른 확인

# 3) 오프라인 ZIP 갱신 (app/ 반영 후)
powershell -NoProfile -ExecutionPolicy Bypass -File ..\scripts\make_offline_zip.ps1
Copy-Item ..\dist\water-living-check-national-offline.zip ..\ -Force

# 4) 커밋 규칙: 메시지 앞에 [DONE][C] / [WIP][C] / [FIX][C] (팀 A/B/C/ALL)
git pull --rebase --autostash origin main
git add -A; git commit -m "[DONE][C] 설명"; git push origin main
gh run list -L 2                   # repo-check·deploy-pages success 확인
```

- 빌드 시 `--external:*.png` 이라 CSS `url(home.png)`·`url(art-compare.png)`·`url(mascot.png)`는 그대로 남고 `app/` 기준 상대경로로 로드됩니다. 새 이미지도 `app/`에 두면 됩니다.
- `.logo svg`, `.copy h1 .mascot`, `.feature:nth-child(2) .art`, `.tiles2` 가 최근 UI 변경 지점입니다.

---

## 5. 작업 규칙 (반드시 지킬 것)

1. **기존 디자인·레이아웃·이미지·3D·인터랙션 유지** — 데이터가 들어가는 자리에만 추가. 좌측 사이드바/관리자 대시보드 금지.
2. **근거 없는 점수·가상 실측 금지** — 실측이 없는 단지에 6/10 L/min 을 자동으로 넣지 않음. "가상 조건으로 체험하기"처럼 명시할 때만 사용.
3. **결측은 `null` 유지** — 0이나 "정상"으로 바꾸지 않음.
4. **자료 상태 배지 6종(색+텍스트)**: MEASURED `실제 측정` 초록 · OFFICIAL `공식 기록 확인` 파랑 · REGIONAL `지역 참고자료` 청록 · INFERRED `근거 기반 추론` 보라 · SIMULATION `가상 체험` 회색 · UNKNOWN `추가 확인 필요` 주황.
5. **개인정보를 수집·저장하지 않음** — 동·호수·이름·연락처·관리사무소 전화번호 등은 배포 파일·서버 DB·화면에 넣지 않음. 사용자 데이터(관심 단지·최근 검색·측정 기록)는 브라우저 `localStorage`에만 저장하고 서버로 보내지 않음. 로그인·OAuth·기기 토큰 없음. 인증키는 배포 파일에 넣지 않음.
6. **⚠️ 다른 에이전트(S-Code)가 같은 저장소에 `chore: save S-Code changes` 커밋을 자동 푸시함.** 작업 전·후 `git pull --rebase --autostash origin main` 하고, **충돌 마커가 커밋되지 않았는지 반드시 확인**:
   ```powershell
   git grep -nE "^(<<<<<<<|=======|>>>>>>>)" -- water-living-check-national
   ```
   마커가 있으면 소스(`site-src/`)를 기준으로 해결하고 `npm run build` → `app/` 복사로 다시 생성. 훅 설치는 `powershell -ExecutionPolicy Bypass -File scripts\install_hooks.ps1` (이 PC는 `core.hooksPath=.githooks` 적용 완료).
7. 응답·문서는 한국어, `진행상황.md`의 표에 작업 항목을 한 줄 추가하는 습관.

---

## 6. 최근 커밋 이력 (신규 → 과거)

> 참고: 아래 과거 커밋 이력에 나오는 P2·B7·B8(기기 토큰·측정 기록 서버 저장·관심 단지·최근 검색 서버 동기화)은 **2026-12-31 사용자 데이터 기능 제거**로 모두 삭제되었습니다. 현재 서버는 공개 읽기 API + 관리자 발행 이력(B11)만 제공합니다.

| 커밋 | 내용 |
|---|---|
| (이번 커밋) | (C) 사용자 데이터 기능 제거(개인정보 미수집): 익명 기기 토큰·`/api/v1/measurements`·`/api/v1/me/*`·측정 표본·사용자 테이블 제거, 쓰기 DB는 `data_versions`만 · 관리사무소 전화번호(`phone`) 제거 · SuZIP v1.11 클라이언트 localStorage 사용자 상태 제거 · 관련 문서 갱신 |
| (이전) | (C) B9 읽기 API 전환: `/apartments/index`(22,671 색인 벌크)·`/apartments/:code/maintenance`(분류별 건수)·`/quality/plants` + 프론트 로더 API 우선·정적 폴백(`initData`·`loadApartment`·`loadApartmentMaintenance`·`loadQualityPlants`) + `test/api.b9.test.js` 5건(총 37건) |
| `45e0a6a` | (C) B8·B7 화면 연결: 측정 표본 `samples` 서버 왕복·기록 표시 · 관심 단지·최근 검색 서버 동기화(`data.js` 7개 메서드, `mergeFavorites`/`mergeRecent`, `syncCollections`) + `tests.mjs` 21 checks |
| `6187eca` | SuZIP-SCode ZIP 반영: 급수환경·수질 A~E 등급, 유형별 우선 확인 후보 50곳(`#/priority`), `property-map detail=environment` + 팀 공통기반 유지 |
| `16b7e2d` | (C) B 서버·데이터 계층: B7 관심단지·최근검색 API(002) · B8 측정 samples·단지 필터(003) · B10 공개 실측 검증 CLI · B11 관리자 publish API · B12 백업 CLI·CORS_ORIGIN·운영 가이드 + 테스트 32건 |
| `edb9552` | (C) 공통 기반 A2: `wlc3` 상태 스키마 버전(v2)·기본값 병합·마이그레이션(`site-src/state.mjs`) + 백업(`wlc3.bak`) + 상태 테스트 8건(총 18) |
| `cea66df` | (C) 공통 기반 A1·A3·A4·A5·A6: `api.request` 래퍼(타임아웃·401 자동 재발급 1회·in-flight 캐시)·`meRoute` `/me/*` 템플릿·`test/helpers.js`·`site-src/ui.js`·`docs/기능추가_체크리스트.md` |
| `4dcf63e` | SuZIP-VSCode ZIP 반영: 건물 유형별(아파트·빌라·원룸·오피스텔·상가) 검색·property-map·브랜드 로고/폰트·추론 근거 비교 + 팀원 P2 API 변경 유지 |
| `8684b61` | (C) P2 익명 기기 토큰 + 측정 기록 서버 저장(쓰기 DB·마이그레이션·API 4종·프론트 API 스위치) + 테스트 26건 |
| `251ce13` | (C) `GET /api/v1/*` 읽기 API 골격(P0~P1) + 테스트 18건 + 문서 갱신 |
| `3cf93ea` | (C) 백엔드 의존성 설치(fastify 5·zod 4·@fastify/cookie·@fastify/rate-limit) + 설계 가이드 §0 추가 |
| `4fae668` | (C) 백엔드 설계 가이드 추가(`docs/백엔드_설계_가이드.md`) |
| `c95907b` | (B) 수질 확인 페이지 개선 + 원격 변경 병합, 충돌 마커 정리 |
| `f6702b3` | (B) 수질 확인 페이지를 실제 정수장 수질 데이터 기반으로 개선 |
| `74c0104` | (C) 홈 타일에서 "현장에서 직접 측정" 삭제(2열 2타일) |
| `3dd29ef` | (C) 오프라인 ZIP 갱신(마스코트 반영) |
| `2d6bbbb` | (C) 히어로 "이사하기 전," 옆 마스코트 + 글씨 뒤에서 미끄러지는 등장 애니메이션 |
| `15a4149` | (C) 오프라인 ZIP 갱신(로고·메뉴·카드 반영) |
| `b807fcb` | (C) 로고 水ZIP(집+물방울) · 헤더 메뉴에서 아파트 찾기/직접 측정 제거 · 홈 비교 카드 이미지 교체 |
| `554ff31` | (C) S-Code 구현 유지 + 실제 데이터 연결(22,671·39곳·98,372건·R1~R6) + `npm run data` 파이프라인·`/api/site/*`·스모크 테스트 |
| `65ae055` | (C) S-Code ZIP 구현 그대로 적용(`dist`·소스·`.blend`/GLB/폰트) |

---

## 7. 남은 일 / 미검증

- [ ] 실제 GPU·모바일 실기에서 3D(WebGL) 성능·터치 조작 검증 (지금까지는 헤드리스 Chrome SwiftShader만)
- [ ] WebGL 미지원 대체 화면 `fallback.js` 실기 미확인
- [ ] Blender 미설치로 `models.py` 재실행 불가(기존 `.blend`·GLB 사용 중)
- [ ] 급수방식·단지/세대 실측 유량·저수조/세대 수질검사·저수조 청소일/펌프 점검일 = **0건** → 공개/제공 자료 확보 후 `data/incoming/` + `npm run data`
- [ ] 서울 등 8개 시도 외 정수장 평균 데이터 없음
- [ ] `<title>`·푸터 문구를 水ZIP으로 바꿀지 사용자 확인 대기
- [ ] (B)가 개선한 수질 페이지 UI를 실제 브라우저로 한 번 더 훑어 회귀 확인 권장
- [ ] 오프라인 ZIP(`water-living-check-national-offline.zip`)은 코드 변경 후 `scripts/make_offline_zip.ps1` 로 갱신 필요(현재 최신 빌드 반영 여부는 커밋 이력 확인)
- [ ] 백엔드 P3~P4 미착수: 관리자 ingest(지금은 CLI `npm run data`), 호스팅·TLS (B11 발행 이력·B12 백업·`CORS_ORIGIN`은 완료)
- [x] **사용자 데이터 기능 제거(2026-12-31)**: P2 익명 기기 토큰·측정 기록 서버 저장, B7 관심 단지·최근 검색 서버 동기화, B8 측정 표본 서버 왕복, OAuth/로그인 계획 모두 삭제. 서버는 공개 읽기 API + 관리자 발행 이력(`data_versions`)만 제공하고 **개인정보를 수집·저장하지 않음**. 관심 단지·최근 검색·측정 기록은 브라우저 `localStorage`에만 저장. 관리사무소 전화번호(`phone`)·FAX 등 연락처도 데이터·API·화면에서 제거
- [x] 공통 기반 A1~A6 중 유지: 프론트 공개 읽기 API 래퍼(`api.request`·타임아웃)·`wlc3` 상태 마이그레이션·테스트 헬퍼(`test/helpers.js`)·UI 헬퍼(`site-src/ui.js`)·`docs/기능추가_체크리스트.md` (A3 `/me/*` 템플릿은 제거)
- [x] B 중 유지: B9 읽기 API 전환(`/apartments/index`·`/apartments/:code/maintenance`·`/quality/plants`, 프론트 API 우선 + 정적 JSON 폴백) · B10 `npm run verify:measurements` · B11 `/api/v1/admin/data-versions`·`/publish`(`ADMIN_TOKEN`) · B12 `npm run backup`·`CORS_ORIGIN`·`docs/운영_배포_가이드.md`
- [x] B9 읽기 API 전환 완료(2026-12-30): 서버 `GET /apartments/index`(22,671 색인 벌크) · `GET /apartments/:code/maintenance`(관리기록 요약+`categories`) · `GET /quality/plants` — 프론트 `initData`(색인·규칙·커버리지)·`loadApartment`(11MB `apartments.json` 대체)·`loadApartmentMaintenance`(`maintenanceFor`, 12MB `maintenance.json` 대체)·`loadQualityPlants` API 우선, 실패/불가 시 정적 JSON 폴백. 건물 유형 자료(`data/properties/*.json`)는 읽기 DB 미보유로 아직 정적 JSON
- [x] B13 신규 소비자 기능은 기능 정의가 없어 제외(2026-12-30 결정). 새 소비자 기능이 필요하면 별도 항목으로 정의 후 `docs/기능추가_체크리스트.md` 절차로 진행(사용자 데이터는 서버 저장 금지)
- [ ] 화면의 단지·수질·규칙 읽기 데이터는 일부 아직 정적 JSON(`data/*.json`) — 건물 유형 자료(`properties/*.json`)·`water_quality.json`·`measurements.json`

---

## 8. ChatGPT에 붙여넣을 시작 프롬프트 (복사용)

```text
너는 이 저장소의 이어서 작업하는 코딩 에이전트다. 저장소: https://github.com/te5695-bot/KWATER (main 브랜치)
프로젝트: Water Living Check(水ZIP) — 아파트 공개데이터 기반 '이사 전 물 확인' 소비자 웹서비스.
먼저 아래 순서로 읽고 현재 상태를 10줄 이내로 요약한 뒤, 내 지시를 기다려라.
1) ChatGPT_인수인계.md (루트) — 최신 상태·규칙·명령어·남은 일
2) water-living-check-national/README.md
3) water-living-check-national/docs/데이터_연결_명세서.md
4) water-living-check-national/site-src/app.js (화면·라우터), site-src/style.css(끝부분 최근 UI 규칙)

꼭 지킬 것:
- 기존 디자인·레이아웃·이미지·3D·인터랙션 유지, 데이터 자리만 연결. 좌측 사이드바/관리자 대시보드 금지.
- 근거 없는 점수·가상 실측 금지(실측 없는 단지에 6/10 L/min 자동 입력 금지), 결측은 null 유지, 상태 배지 6종(색+텍스트).
- 개인정보를 수집·저장하지 않는다. 서버에 사용자 데이터(기기 토큰·측정 기록·관심 단지·최근 검색) 저장·로그인·OAuth 금지. 사용자 상태는 브라우저 `localStorage`에만 저장.
- 수정은 site-src/ 에서 → 루트에서 `npm run build:site` (app/app.js·app.css 직접 빌드) → `npm test`(42/42)·`node site-src/tests.mjs` 확인. 백엔드(`server/src/`)는 `npm run test:api`도 확인.
- 다른 에이전트가 `chore: save S-Code changes` 커밋을 자동 푸시한다. 작업 전후 `git pull --rebase --autostash origin main` 후 `git grep -nE "^(<<<<<<<|=======|>>>>>>>)" -- water-living-check-national` 로 충돌 마커가 없는지 확인하고, 있으면 소스부터 다시 빌드해 해결한다.
- 커밋 메시지는 `[DONE][C] 설명` 형식, 푸시 후 `gh run list -L 2` 로 repo-check·deploy-pages success 확인. 답변은 한국어.
```

---

## 9. 참고 문서

- `water-living-check-national/README.md` — 실행·기능·데이터 연결 요약
- `water-living-check-national/docs/데이터_연결_명세서.md` — 데이터 건수·연결 지점·신규 자료 투입 방법·검증 결과
- `water-living-check-national/docs/소비자_웹서비스_가이드.md` — 화면별 사용 안내
- `water-living-check-national/docs/기능추가_체크리스트.md` — 공통 기반(A1~A6) 위에 새 기능을 추가하는 절차·템플릿·회귀 체크리스트
- `water-living-check-national/docs/운영_배포_가이드.md` — 운영·배포(HTTPS·환경변수·백업·마이그레이션·공개 실측 검증·관리자 API)
- `water-living-check-national/README.md` / `site-src/README.md`·`START_HERE.md` — S-Code 원본 구현 메모
- `water-living-check-national/docs/데이터_사전.md`, `데이터_출처_목록.md`, `데이터_확보율_품질_보고서.md`, `API_연동_설명서.md`, `AI_추론_3D_시뮬레이션.md`
- `진행상황.md` — 항목별 완료 이력(1~34), `인수인계.md` — 레거시(대시보드) 관련 인수인계
- 스크린샷: `water-living-check-national/docs/screenshots/` (`ui-*.png`, `mascot-*.png`, `data-*.png`, `site-*.png`)
