# Water Living Check — 전국 아파트 물관리 공개데이터 대시보드

K-apt(공동주택관리정보시스템) 공개 자료와 K-water 정수장 수질 자료를 **실제로 수집·정제**해 만든 전국 아파트 물관리 정보 대시보드입니다.
가상 단지·임의 수치는 없습니다. 자료가 없는 항목은 **"미확인 / 미확보"**로 표시합니다.

| 요약 (2026-12-30 기준) | 값 |
|---|---|
| 수집 단지 (K-apt `kaptCode` 중복 제거) | **22,671개** (시도 16 / 시군구 코드 255) |
| 단지 상세 확보 | 22,670 (99.9%) |
| 좌표(WGS84) / 주소 / 사용승인일 / 세대수 | 99.2% / 100% / 100% / 99.7% (세대수 합 12,664,479세대) |
| 급수방식 | 0% (K-apt 미제공 → 인증키 필요) |
| 수도시설 공개 기록(계약·입찰 키워드) | **105,849건** · 연결 단지 16,296개 (71.8%) · 미매칭 5,013건 |
| 정수장 수질 | K-water 정수장 39곳 · 2025년 · 8개 시도 (단지 수질 아님) |
| 지역 단수·동파 | 미확보 (인증/로그인 필요) |

> 자세한 수치·한계는 [`docs/데이터_확보율_품질_보고서.md`](docs/데이터_확보율_품질_보고서.md), 출처·기준연도는 [`docs/데이터_출처_목록.md`](docs/데이터_출처_목록.md)를 보세요.

---

## 1. 바로 실행하기 (Node 기반, 인터넷 연결 불필요)

Node 22.5 이상만 있으면 됩니다(외부 패키지 설치 불필요 — 서버는 내장 `http` 모듈, 데이터는 저장소에 포함된 공개데이터).

### 방법 A — Node 서버로 실행 (권장)
```powershell
cd water-living-check-national
npm start                 # = node app/server.js, 기본 포트 8080
# 브라우저에서 http://localhost:8080
```
- `npm run dev` — 파일 변경 시 자동 재시작(`node --watch`)
- `npm run data` — **데이터 갱신 한 번에** (`scripts/refresh_data.js`): 기존 공개데이터 + `data/incoming/` 새 자료 → `app/data/*.json` + `data/review/` 검증 리포트. 상세는 [`docs/데이터_연결_명세서.md`](docs/데이터_연결_명세서.md)
- `npm run data:quality` — **수질 확인 페이지용 정수장 월별 상세 데이터** 생성(`scripts/build_water_quality_details.js`): 원본 CSV(인턴실습 폴더 또는 `water-trust/data/raw/`) → `app/data/water_quality_plants.json` (39개 정수장 × 12개월 × 15개 지표, 값은 원본 그대로, 빈 값은 `null`)
- `npm test` — Node 서버를 임시 포트로 띄워 라우트·정적 자산·GLB·데이터 API·수질 상세 데이터·SQLite 데이터를 확인하는 스모크 테스트(41개 검사)
- `PORT=3000 npm start` — 포트 변경
- 주소는 사람이 읽기 쉬운 경로입니다: `/`, `/search`, `/map`, `/apartment/:code`, `/experience`, `/experience/simultaneous`, `/compare`, `/quality`, `/facility`, `/measure`, `/analysis`, `/favorites`, `/sources` (서버가 모두 `app/index.html` 로 연결하고 브라우저 라우터가 그립니다). `/dashboard.html` 은 기존 대시보드 보존본입니다.
- 데이터 API: `GET /api/health`, `GET /api/stats`, `GET /api/search?q=래미안&sido=서울특별시&limit=20&offset=0`(SQLite FTS5), `GET /api/apartment/<kaptCode>`, `GET /api/coverage`.
- **백엔드 읽기 API v1** (Fastify 5, 새 코드): `npm run start:api` (= `node server/src/main.js`, 같은 8080 포트에서 `app/` 정적 + `/api/v1/*` 함께 서빙) · 계약 테스트 `npm run test:api`(37건).
  - `GET /api/v1/health` · `/apartments?q=&sido=&sigg=&limit=&offset=` · `/apartments/:code` · `/apartments/:code/measurements?scope=public` · `/quality/regions/:sido` · `/rules` · `/coverage` · `/sources`
  - 응답 봉투 `{ data, meta:{ dataVersion, storage:"db"|"json" } }`, 공개 조회 ETag+`max-age=300`(304), 결측은 `null`+`status:"UNKNOWN"`. DB(`db/water_living_check.sqlite`, git 미추적)가 없으면 `app/data/*.json` 폴백. 설계·현황: [`docs/백엔드_설계_가이드.md`](docs/백엔드_설계_가이드.md)
  - **내 측정 기록(P2)**: `POST /api/v1/auth/device`(익명 기기 토큰 httpOnly 쿠키) → `POST /api/v1/measurements`(서버가 `60×용량(L)÷시간(초)` 재계산) · `GET /api/v1/me/measurements` · `DELETE /api/v1/me/measurements/:id`. 쓰기 DB `db/app.sqlite`(WAL, git 미추적, `npm run migrate` 또는 서버 시작 시 자동 마이그레이션), 테스트 `npm run test:api`(37건)
  - **B9 읽기 API 전환**: `GET /api/v1/apartments/index`(22,671단지 경량 색인) · `GET /api/v1/apartments/:code`(단지 상세) · `GET /api/v1/apartments/:code/maintenance`(관리기록 요약·분류별 건수) · `GET /api/v1/quality/plants`(정수장 월별 상세). 소비자 화면은 API 가 있으면 이 API 들을 먼저 쓰고(단지 색인·단지 상세·관리기록·정수장 상세·규칙·커버리지), 없으면 기존 정적 JSON(`data/*.json`)으로 폴백합니다. 건물 유형 자료(`data/properties/*.json`)는 아직 정적 JSON
  - **B 서버·데이터 계층 + 화면 연결(B8·B7 완료)**: B7 `GET/PUT/DELETE /api/v1/me/favorites[/:code]` · `/api/v1/me/recent-searches[/:code]`(기기별, `002_me_collections.sql`) — 소비자 화면의 관심 단지·최근 검색이 서버와 동기화(`syncCollections`, 아파트 코드만·실패 시 `localStorage` 유지) · B8 측정 `samples`(최대 3개)·`GET /api/v1/me/measurements?apartmentCode=`(`003_measurement_samples.sql`) — `#/measure`가 3회 측정 표본을 서버로 보내고 기록에 표시 · B10 `npm run verify:measurements -- [후보.json] [--apply]`(근거·범위·개인정보 검증 후 공개 실측 반영) · B11 `GET /api/v1/admin/data-versions`·`POST /api/v1/admin/publish`(`ADMIN_TOKEN`, `ADMIN_IPS`, 없으면 503) · B12 `npm run backup`(SQLite 백업), `CORS_ORIGIN` 제한, [`docs/운영_배포_가이드.md`](docs/운영_배포_가이드.md)
  - 소비자 화면은 `/api/v1/health`가 응답하는 서버(`npm run start:api`)에서만 내 측정 기록·관심 단지·최근 검색을 서버와 동기화하고 읽기 API 를 사용하며, GitHub Pages·`file://`·기존 `npm start`에서는 기존 `localStorage`·정적 JSON(`data/*.json`) 폴백으로 동작합니다.
  - **공통 기반(새 기능 추가 전)**: 상태 스키마·마이그레이션 `site-src/state.mjs`(`wlc3`, v2, `wlc3.bak` 백업) · 프론트 API 래퍼 `site-src/data.js`의 `api.request()`(타임아웃·401 시 기기 재발급 1회) · `/me/*` 공통 템플릿 `server/src/lib/meRoute.js` · 테스트 헬퍼 `test/helpers.js` · UI 헬퍼 `site-src/ui.js` · 절차 [`docs/기능추가_체크리스트.md`](docs/기능추가_체크리스트.md)

### 방법 B — 파일을 그냥 연다 (오프라인 단일 폴더, 선택)
`app/index.html` 을 더블클릭해도 동작합니다(해시 라우팅 `#/search` 자동 전환). 데이터·3D·폰트 대체까지 모두 로컬 파일이라 네트워크 없이 그대로 동작합니다.

### 소비자 웹서비스 구성 (외부 구현 그대로 적용 — 해시 라우팅)
`app/index.html` 은 `WaterLivingCheck_AI.zip` 구현을 **그대로** 적용한 것입니다(소스: `site-src/`, 빌드 결과: `app/`). 라우팅은 `#/` 해시 방식입니다.

- 헤더: 아파트 찾기 · 3D 물줄기 체험 · 수질 확인 · 우리 집과 비교 · 직접 측정 + 관심 단지 ♥ · 최근 검색
- **홈 `#/`**: 시안 이미지(`home.png`) 히어로 + 검색창 + "어떤 것이 궁금하세요?" 카드 2개(3D 물줄기 체험·우리 집과 비교) + 타일 3개(수질·직접 측정·시설)
- **아파트 찾기 `#/search` · 지도 `#/map` · 단지 상세 `#/apartment/<이름>`**: 예시(가상) 단지와 직접 등록한 이름에서 검색, 지도는 네이버 지도 검색으로 이동
- **3D 물줄기 체험 `#/experience`**: 욕실 3D(`shower.glb`, `room.glb`), 유량 프리셋 4·8·12 L/min + 슬라이더, 2L 충전 시간·10분 사용량 계산, 물 켜기/끄기, 시점 초기화
- **동시 물 사용 체험 `#/experience/simultaneous`**: 함께 쓰는 물 5종 + 공급수두·관경·관 길이 조절, 단일 공통관 수리 모형(Darcy–Weisbach 가정)
- **우리 집과 비교 `#/compare`**: 현재 집 6 L/min vs 이사 예정지 10 L/min(가상) 좌우 동시 재생, 2L에서 왼쪽 20초·오른쪽 12초, 5L에서 50초·30초, 일시정지·재개·2×·5×, 물통 2·5·10L, 슬라이더 탐색, 전체화면, 좌우 교체, 세 번째 단지 추가, 설정(직접 입력·측정 기록·가상)
- **수질 확인 `#/quality`**: 실제 K-water 정수장 법정수질검사 데이터(39곳 · 2025년 1~12월 · 468건). 제목 아래 아파트 검색창(선택하면 그 단지 시·도의 정수장으로 이동), 지역(시·도)→정수장 선택(단지 선택 시 해당 시·도 정수장 먼저 표시), **주요 지표 카드 4개(탁도·pH·잔류염소·일반세균) 한 줄 배치**(측정값·단위·별표1 기준·기준 충족 여부·쉬운 설명·`?` 툴팁), **카드 표시 기준 최신 검사값(2025년 시점) / 연간 평균(가상 데이터, 실제 값 아님 명시)**, **월별 추이 그래프**(이 정수장에서 모든 달 0인 항목은 카테고리 제외, 선택한 용어 설명을 그래프 위에 표시, 기준선은 항상 표시, 점 선택 시 그 달 값), **전체 수질 항목은 왼쪽 드롭다운으로 한 항목씩 카드 표시**(모든 달 0인 항목은 목록에서 제외), 월별 검사값 표, 자료 출처·측정 시점·정수장≠수도꼭지 안내. 값이 없는 칸은 "측정 정보 없음"
- **급수시설 `#/facility`**: 건물 3D(`building.glb`) + 관리사무소 확인 질문 4개(모두 미확인)
- **직접 측정 `#/measure`**: 위치·온도·개방·사용 조건 + 용기 용량, 타이머 또는 시간 입력 → `Q = 60V/t`, 3회 중앙값, 기록 저장(localStorage), 현재 집/이사 예정지 적용
- **분석·출처 `#/analysis`·`#/sources`**, **관심 단지 `#/favorites`·최근 검색 `#/recent`**
- 3D는 `dist`의 GLB 모델 + Three.js r170(번들), WebGL 미지원 시 실시간 Canvas 대체(`fallback.js`)
- 검증: `node site-src/tests.mjs` → 21 checks passed / 헤드리스 Chrome 비교 시뮬레이션 6초 0.6L·1L, 20초 2L·2L 확인

### 데이터 연결 (S-Code 보유 공개데이터만 연결 · 디자인 그대로)
- **아파트 기본정보 22,671단지**(K-apt 공개, 2026-12-30) — 홈 검색 자동완성(단지명·지역·도로명주소)·`#/search`·`#/apartment/<코드>` 공개정보 표
- **정수장 수질 39곳 / 8개 시도**(K-water 2025년) — `#/quality` 정수장별 월별 값·기준 충족 여부·지역 평균(지역 참고자료 배지, 세대 수질 아님)
- **공개 관리기록 98,372건 / 16,296단지**(계약 98,306 · 입찰공고 66) — `#/facility` 급수시설 관련 기록 최근 8건(입찰공고는 교체 완료 아님 표시)
- **국내 사례 추론규칙 R1~R6** — `#/analysis` 규칙별 확인된 사실·원인·한계·원문 출처
- **미확보** — 급수방식, 단지·세대 실측 유량, 저수조·세대 수도꼭지 수질검사, 저수조 청소일·펌프 점검일 → `추가 확인 필요` 배지. 단지 선택 시 "해당 단지의 실제 세대 유량 측정자료가 확보되지 않았습니다." 안내 + 직접 측정하기 / 측정값 입력하기 / 가상 조건으로 체험하기
- 서버 API: `/api/site/apartments`, `/api/site/apartment/:code`, `/api/site/quality?sido=`, `/api/site/rules`, `/api/site/coverage` (`services/*.js`)
- 새 자료는 `data/incoming/` 에 넣고 `npm run data` → 컬럼 자동 인식·표준 매핑·검증·반영(`data/review/` 리포트)
- 소스: `site-src/app.js`·`data.js`·`data-badges.css` (빌드: `site-src` 에서 `npm ci && npm run build` 후 `dist/app.js`·`app.css`·`fonts/`를 `app/` 로 복사)
- 수질 확인 데이터: `app/data/water_quality_plants.json` (`npm run data:quality` 로 생성, `npm run data` 가 다시 쓰지 않음) · 기준은 `app/data/water_quality.js` 의 `standards`(「먹는물 수질기준 및 검사 등에 관한 규칙」 별표 1)를 그대로 사용

> 참고: 이전 단계에서 만든 React 없는 정적 SPA(`app/site/*`)는 더 이상 `index.html`에서 불리지 않습니다(파일만 보존).

### 기존 대시보드 사용법 (`app/dashboard.html`, 보존)
- 상단 탭(또는 키보드 `1`~`6`)으로 **① 단지탐색(검색·지도) ② 지역분석 ③ 단지비교 ④ 정책지원 ⑤ 출처·확보율 ⑥ AI 추론·3D** 이동.
- **단지탐색**: 검색어(단지명·지역명·주소) + 시도/시군구/연식/분양형태 필터. 지도는 마우스 휠·`＋/－` 버튼 확대, 드래그 이동, 숫자 원(클러스터) 클릭 시 지도는 그대로 둔 채 왼쪽 목록을 그 구역 단지로만 필터(다시 클릭·`해제 ✕` 버튼·필터 변경 시 해제). 레이어 4종(단지 수 / 세대수 / 공개기록 보유 / 정수장 탁도(시도)).
- 단지 카드 클릭 → 오른쪽/아래 상세 패널(기본정보, 주소, 공개 기록, 지역 참고, **입주 전 맞춤 확인사항 체크리스트**).
- ♥ 관심단지, `비교함 담기`(최대 3개) → **단지비교**에서 항목별 비교·인쇄(PDF 저장).
- **정책지원**: 예산·단지당 비용 슬라이더로 점검 가능 단지 수 시뮬레이션(가정 기반 계산임을 화면에 명시) + 규칙 기반 우선 점검 후보.
- **출처·확보율**: 단지 수, 상세·주소·좌표·급수방식 확보율, 공개기록 보유 단지, 미매칭 수, 시도별 현황, 정수장 수질, 출처 목록·미확보 목록.
- **AI 추론·3D**(키보드 `6`): 기본 화면은 **「Premium Water Digital Twin」 실시간 3D 체험 6장면**입니다. 화면 위 탭 또는 오른쪽 패널에서 조작하고, **기존 상세 분석(물 나오는 모습 3D·2D 수압 추론 도식·수질 경로·단지 비교·사례·검증)은 맨 아래 "기존 상세 분석 펼치기"** 를 펼치면 그대로 나옵니다.
  1. **욕실 샤워기 체험** — 레인샤워 물줄기가 중력 포물선으로 낙하·바닥에서 튀김·물보라(GLSL 입자). 공급 조건(가상 수압 → 유량 `q ∝ √P`, 또는 직접 측정) → 유량·물줄기 변화, **물 공급 중단** 시 잔수만 낙하, 전체화면.
  2. **아파트 급수구조** — 외벽·창문·베란다·옥상 물탱크·지하 저수조·부스터펌프·입상관·층별 분기관·계량기·감압밸브·선택 세대. 회전·줌·층 선택·급수방식(가상)·외벽 투명도·실시간 단면·물 흐름 입자·시설 클릭 설명. 공개자료는 동수·복도유형·사용승인만 반영, 최고층·급수방식은 **가상 설정**.
  3. **물줄기 비교** — A 12 L/min vs B 6 L/min(가상 예시) 좌우 동시 재생, 슬로모션 ×0.35, 10L 물통 충전 막대, 유량 차이 자동 계산.
  4. **투명 물통** — `필요 시간 = 용량 ÷ 유량 × 60`, `수위 = min(용량, 유량 × 실제 경과초 ÷ 60)`. 유량 0이면 충전 불가.
  5. **배관 절개** — 정상 통수 / 침전물(유효 관경 65%) / 교체·세척 후 3상태, 동일 유량·동일 공급압력 조건 전환, Darcy–Weisbach 계산(모두 가정 조건).
  6. **국내 사례** — CASE01 울산 남구 · CASE02 서울 강서구 · CASE03 인천 서구 3D 설명 도식 + 원문에서 확인된 내용·수치·추정 원인.
  - 급수방식·최고층은 공개 DB에 없으므로 **보라색 "가상 설정"** 이 기본이고, 공급압력을 "실측 입력"한 경우에만 절대 수압을 표시합니다. 단지별 수질 측정값은 **미확보**이며 수질 비교는 시도 정수장 평균만 가능합니다. 독립 검증은 수행하지 않아 검증 지표는 **"미산출"** 입니다. 연식만으로 녹물·부식·수압 저하를 단정하지 않습니다.
  - 3D 모델은 **절차적 Three.js 모델**로 동작합니다. Blender GLB(`app/models/*.glb`)는 아직 없고(Blender 미설치 → `blender/generate_models.py`는 작성만·실행 미검증), 아파트 장면의 `[Blender GLB 보기]` 버튼은 GLB가 있을 때만 교체합니다.
  - **접힌 기존 상세 분석**: ① 물 나오는 모습 3D(층별 물줄기·"내 단지 · 우리 집 층 물 나오는지 확인" 카드·연식 반영(가상)) · ② 수압 추론 도식(2D·R1~R6) · ③ 샤워기 체험 · ④ 수질 경로 7구간 · ⑤ 단지 비교 3D(최대 3개) · ⑥ 사례·검증.
- 딥링크: `index.html?q=래미안`, `index.html?layer=wq`, `index.html#region`, `index.html#apt/A13593908`, `index.html#compare/A10027446,A10020645,A10025094`, **새 3D 장면** `index.html?x3=shower|apartment|compare|tank|pipe|cases&apt=A36784101#sim3d` (예: `index.html?x3=apartment&apt=A36784101#sim3d`), **레거시** `index.html#sim3d/A36784101` (`#sim3d/<kaptCode>/<탭>` — 탭 `build|infer|shower|quality|compare|case`, 뒤에 옵션 `/preset`(울산 프리셋 가상) `/dry`(직결 15층 공급 불가) `/zoom`(선택 층 확대) `/with=코드,코드`(compare에서 함께 비교할 단지) 예: `#sim3d/A36784101/build/preset/zoom`, `#sim3d/A46377908/compare/with=A36784101,A50013011` — 레거시 딥링크는 접힌 상세 분석을 자동으로 펼칩니다)
- **미리보기 런처**: `app/demo_water_3d.html` — 새 6장면 및 기존 화면으로 바로 이동하는 링크 모음(안내용)
- `발표 모드`(전체 화면), 인쇄용 CSS 포함.

---

## 2. 폴더 구조

```
water-living-check-national/
├─ app/
│  ├─ index.html            대시보드 (단일 HTML + app/data/*.js, 6탭). `AI 추론·3D` 안에 `#exp3d`(새 3D) + `<details id="s3legacy">`(기존 상세 분석)
│  ├─ exp/                  새 3D 기본 화면(Premium Water Digital Twin 6장면): main.js, apartmentScene.js, bathroomScene.js, waterParticles.js, materials.js, hydraulicModel.js, pressureEngine.js, dataIntegration.js
│  ├─ shaders/              GLSL 셰이더(water.vert/frag, waterSurface.vert/frag)
│  ├─ models/               Blender GLB 보관 폴더 — 현재 README만(Blender 미실행, 앱은 절차 모델 동작)
│  ├─ sim3d.js              [레거시·접힘 영역] AI 추론 규칙 엔진(R1~R6) + Three.js 3D 뷰 4개(build·shower·quality·compare) + 2D 추론 도식
│  ├─ vendor/three.min.js   Three.js r149 UMD (오프라인용, 전역 THREE) + OrbitControls·BufferGeometryUtils·GLTFLoader·RoomEnvironment(r149 클래식 변환)·gsap.min.js
│  ├─ demo_water_3d.html    미리보기 런처(링크 모음)
│  ├─ server.js             (선택) 로컬 정적 서버 + SQLite 검색 API
│  └─ data/                 대시보드용 데이터 (file:// 실행용 전역 변수)
│     ├─ apartments.js  history.js  water_quality.js  meta.js  map_kr.js
│     └─ cases.js           국내 사례 DB(CASE01~06 + 검증 후보 3건)
├─ collector/               실제로 실행한 수집·정제 코드 (Node.js)
│  ├─ 01_collect_kapt_list.js        전국 법정동 5,067개 → 단지 목록 22,671
│  ├─ 02_collect_kapt_detail.js      단지 상세(4워커, 재개)
│  ├─ 03_collect_kapt_maintenance.js 수의계약·입찰공고 키워드 검색
│  ├─ 04_build_geo.js                행정구역 경계 → 오프라인 SVG 지도 데이터
│  ├─ 05_build_dataset.js            통합 DB / CSV / 대시보드 데이터 / 확보율
│  ├─ 06_build_cases.js              사례 DB → app/data/cases.js (+ SQLite)
│  └─ lib/ (kapt_client.js, coords.js, parse_kapt_detail.js)
├─ data/
│  ├─ raw/kapt/             수집 원본 JSONL(로그, 진행 마커 포함)
│  ├─ raw/geo/              행정구역 경계 원본
│  └─ refined/              apartments.csv·json, maintenance_history.csv,
│                           coverage.json, data_sources.json, water_quality_plants_2025.json,
│                           domestic_cases.json(국내 사례·원문 대조 메모)
├─ blender/build_water_model.py   Blender(bpy) 파라메트릭 모델 스크립트 (실행 미검증)
├─ blender/generate_models.py     새 6장면용 모델 생성 스크립트(.blend 4 + .glb 6, `npm run models`) — 작성만, 실행·문법 미검증
├─ scripts/vendor_three_extras.js Three.js r149 예제(jsm) → 클래식 스크립트 변환 도구
├─ db/water_living_check.sqlite    통합 DB (약 58MB)
├─ python/                  인증키 필요 데이터용 OpenAPI 수집·외부파일(CSV/XLSX/JSON) 적재 코드
├─ docs/                    보고서·사전·출처·API 연동 설명서, AI_추론_3D_시뮬레이션.md (+ 스크린샷)
└─ package.json             의존성: proj4 (좌표 변환)만 사용 (3D는 vendor에 포함)
```

---

## 3. 데이터 갱신 (재수집)

```powershell
cd water-living-check-national
npm install                                   # proj4

# 1) 전국 단지 목록 (법정동 5,067개 조회, 약 1시간)
$env:KAPT_DELAY_MS="100"; node collector/01_collect_kapt_list.js
# 2) 단지 상세 (약 22분, 4워커)
$env:DETAIL_WORKERS="4"; $env:DETAIL_DELAY_MS="200"; node collector/02_collect_kapt_detail.js
# 3) 공사이력 키워드 19개 × 2023~2026 × (수의계약+입찰공고) (약 25분)
$env:MAINT_DELAY_MS="700"; $env:MAINT_MAX_PAGES="200"; node collector/03_collect_kapt_maintenance.js
# 4) 지도 데이터, 5) 통합 빌드
node collector/04_build_geo.js
node collector/05_build_dataset.js
```

- 모든 단계는 **재개 가능**합니다(완료 마커 `bjd_done.txt`, `maint_done.txt`, 이미 수집한 kaptCode는 건너뜀). 중단 후 같은 명령을 다시 실행하면 이어서 받습니다.
- K-apt 세션(CSRF)은 약 1분 내외로 만료되어 클라이언트가 35초마다 재발급하고, 실패 시 백오프 재시도합니다.
- K-apt는 공개 화면이지만 운영 기관 서버입니다. `minDelay`를 낮추거나 워커를 4개 이상으로 늘리지 마세요.

---

## 4. 인증키가 필요한 데이터 (아직 미확보)

| 데이터 | 번호 | 필요한 것 |
|---|---|---|
| 국가상수도 단수·동파 / 동파분석 | 15118069 / 15117811 | 로그인 + 보안문자(파일 다운로드) |
| 공동주택 단지 기본정보(급수방식 등) | 15073271(파일) / 15058453(API) | 로그인 또는 인증키 |
| 공동주택 단지목록 API | 15057332 | 인증키 |
| 건축HUB 공동주택 기본정보 | 15134735 | 인증키 |
| 상수도 시설·법정수질·급수과정·수도꼭지 | 15089952 / 15090339 / 15093986 / 15093931 | 인증키·로그인 |
| 기상청, KOSIS, LH·SH·GH | — | 인증키·로그인 |

- **받으면 할 일**: data.go.kr 활용신청 → 일반 인증키(Decoding) → `$env:DATA_GO_KR_KEY="..."` → `python/collect_public_api.py` (OpenAPI) 또는 파일 다운로드 후 `python/import_external.py` (CSV/XLSX/JSON → SQLite) → `node collector/05_build_dataset.js`.
- 절차·서비스 목록·주의사항: [`docs/API_연동_설명서.md`](docs/API_연동_설명서.md), [`python/README.md`](python/README.md).
- **주의**: `python/` 코드는 Python 이 없는 환경에서 작성해 **실행 검증하지 못했습니다**(구조만 제공). `collect_public_api.py` 의 End Point 는 포털 문서로 확인해야 합니다(`verified: False`).
- 급수방식 컬럼(`water_facilities.supply_type`)과 지역 단수·동파·기상 테이블(`regional_outages`, `regional_freezing`, `weather`)은 스키마만 있고 **행은 비어 있습니다**. 대시보드 확보율 화면은 아직 이 테이블들을 읽지 않습니다(연동 시 `05_build_dataset.js` 의 `coverage` 계산 확장 필요).

---

## 5. 구현 / 미구현

**구현 (실데이터로 동작 확인)**
- 전국 22,671단지 수집·정제·SQLite 적재, CSV/JSON 산출
- 단지 검색(이름·지역·주소), 필터(시도/시군구/연식/분양형태), 페이지네이션(30개씩 756페이지)
- 실제 좌표 기반 오프라인 SVG 지도(시군구 채색 4레이어, 마커·클러스터·호버 툴팁·확대/이동)
- 단지 상세 패널, 규칙 기반 입주 전 체크리스트, 관심단지·비교함(localStorage), 최대 3개 비교표·인쇄
- 지역별 분석(시도/시군구), 정책 시뮬레이션(가정 기반), 출처·확보율 대시보드
- 수집 코드 6단계(재개·재시도·세션 갱신), 로컬 서버 + FTS5 검색 API
- AI 추론·3D 탭: **Premium Water Digital Twin 실시간 3D 6장면**(욕실 샤워기·아파트 급수구조·물줄기 비교·투명 물통·배관 절개 Darcy–Weisbach·국내 사례 3D 도식, GLSL 입자 셰이더·PBR·OrbitControls), 기존 상세 분석(규칙 엔진 R1~R6·결과 8항목·층별 물줄기 3D·2D 추론 도식·수질 경로·단지 비교 3D·검증 대시보드)은 접힘 영역에서 동일 동작, 데이터 4분류 색상 배지

**미구현 / 제한**
- 급수방식, 지역 단수·동파, 기상, KOSIS, LH/SH/GH, 건축HUB, 급수과정·수도꼭지 수질 → **인증키·로그인 필요(미확보)**
- 대시보드 내 CSV/XLSX/JSON 직접 가져오기 UI → Python 도구(`python/import_external.py`)로만 제공(미검증)
- 단지별 수질(세대·수도꼭지) → 확보하지 못함(정수장 수질만)
- 2026년 신설 시군구 12개 코드(1,128단지)는 지도 경계 미반영(채색 누락, 통계에는 포함)
- Python 코드 미실행, Blender 스크립트(`blender/build_water_model.py`, `blender/generate_models.py`) 미실행(**실행·문법 미검증**) → `app/models/*.glb` 없음, 앱은 절차적 Three.js 모델로 동작, `[Blender GLB 보기]`의 GLB 로딩 성공 경로 미검증
- AI 추론 **독립 검증 0건** → 판단가능률·원인구간 일치율·판단 보류율·오판율은 "미산출"(수치 임의 생성 안 함). 3D는 headless Chrome(SwiftShader) 스크린샷 + 앱 내 브라우저(실제 GPU) 상호작용으로 검증(실제 GPU 프레임률 수치·모바일 터치·사람 클릭 전체 흐름은 미검증)

---

## 6. 해석할 때 꼭 알아둘 것

1. **모집단은 "K-apt 공개 조회에서 나온 단지" 22,671개**입니다. 전국 모든 공동주택 단지 수가 아니며(K-apt 미등록 소규모 단지, 오피스텔 등 제외), 확보율 100%는 이 모집단 기준입니다.
2. **"공개 기록 없음" ≠ "공사·점검 없음"**. K-apt 입찰공고·수의계약 제목에서 19개 키워드로 검색된 기록만 있습니다. 기록이 많은 단지가 더 위험하다는 뜻도 아닙니다.
3. **수의계약 기록은 계약 체결 단계**이며 공사 완료가 아닙니다. 입찰공고는 공고 단계입니다.
4. **정수장 수질은 단지·세대 수질이 아니며**, 시도 평균은 그 단지에 공급하는 정수장의 수질도 아닙니다(같은 시도 단지는 같은 값).
5. **지역 단수·동파는 미확보**이므로 단지 동파 이력처럼 보여주지 않습니다.

---

## 7. 문서

| 문서 | 내용 |
|---|---|
| [`docs/데이터_확보율_품질_보고서.md`](docs/데이터_확보율_품질_보고서.md) | 실제 확보 단지·지역 수, 확보율 표, 시도별 현황, 품질 이슈·한계 |
| [`docs/데이터_출처_목록.md`](docs/데이터_출처_목록.md) | 출처·URL·수집 방법·기준연도·라이선스 |
| [`docs/데이터_사전.md`](docs/데이터_사전.md) | 원본 JSONL·정제 CSV·SQLite 스키마·대시보드 데이터 구조·확보율 정의 |
| [`docs/API_연동_설명서.md`](docs/API_연동_설명서.md) | K-apt 공개 요청 절차, 인증키 발급, OpenAPI·파일 반입, 재수집, 서버 API |
| [`docs/AI_추론_3D_시뮬레이션.md`](docs/AI_추론_3D_시뮬레이션.md) | AI 추론 규칙(R1~R6)·국내 사례 원본 대조·데이터 4분류·수리식·3D 뷰·검증 대시보드·한계 |
| [`python/README.md`](python/README.md) | Python 수집·적재 도구 사용법(미검증 안내) |
| [`docs/기능추가_체크리스트.md`](docs/기능추가_체크리스트.md) | 공통 기반(A1~A6) 위에 새 기능(라우트·마이그레이션·상태·UI) 추가하는 절차·템플릿·회귀 체크리스트 |
| [`docs/운영_배포_가이드.md`](docs/운영_배포_가이드.md) | 운영·배포 절차(HTTPS·환경변수·백업·마이그레이션·공개 실측 검증 CLI·관리자 API) |
| `docs/screenshots/` | 대시보드 화면 캡처 (`08~17_sim3d_*.png` = 기존 AI 추론·3D 탭, 16 = 물 잘 나오는지 확인 카드, 17 = 단지 비교 3D / `18~23_x3_*.png` = 새 Premium Water Digital Twin 6장면: 샤워기·아파트·비교·물통·배관·사례) |
| [`app/models/README.md`](app/models/README.md) | Blender GLB 폴더 안내 — 현재 GLB 없음(절차 모델 동작), 생성 명령 `npm run models` |
