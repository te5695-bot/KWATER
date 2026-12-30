# Water Living Check (水ZIP) — 작업 인수인계서 (ChatGPT 전달용)

> **작성일**: 2026-12-30
> **저장소**: `https://github.com/te5695-bot/KWATER.git` (origin) — fork: `https://github.com/nkav123r-lgtm/KWATER.git`
> **로컬 경로**: `C:\Users\kwater\Desktop\해커톤`
> **현재 HEAD = origin/main = `aed4b24`** (이 문서 추가 커밋. 그 직전 `10d7a26`은 팀원 C의 인수인계 문서/오프라인 ZIP 갱신, 기능 기준 병합 커밋은 `c95907b`, 내 마지막 기능 커밋은 `8f4e949`)
> **진행 중인 미커밋 변경**: 없음 (clean)
>
> 이 문서 하나만 ChatGPT에 붙여넣으면 지금까지의 맥락을 그대로 이어받을 수 있게 정리한 것입니다.
> (참고: 같은 루트에 다른 세션/팀원이 작성한 전체 프로젝트 개요 문서 `ChatGPT_인수인계.md`도 있음 — 함께 붙여넣으면 더 좋습니다. 이 문서는 주로 'S-Code 세션에서 한 작업과 최신 동작 사양·주의사항'에 집중합니다.)

---

## 0. 한눈에 요약

- K-water 해커톤 프로젝트 **Water Living Check(水ZIP)** — 아파트 수질·급수환경을 계약 전 확인하는 소비자 웹서비스.
- 산출물 2개:
  1. **새 소비자 웹서비스**: `water-living-check-national/app/index.html` (299B 셸) → 번들 `app/app.js` + `app/app.css`
     - 소스는 `water-living-check-national/site-src/` (`app.js`, `style.css`, `data.js`, `visual.js`, `math.mjs` …)
     - `npm run build:site` (esbuild) 로 `site-src` → `app/app.js` / `app/app.css` 생성
  2. **기존 대시보드(단지탐색 지도 포함 6탭)**: `water-living-check-national/app/dashboard.html` (단일 HTML 파일, 빌드 없음)
- 이번 세션 작업(모두 `origin main`에 push 완료):
  - 대시보드 지도 마커 정책(기본 상태 원/숫자 숨김 → 시군구 단위 확대 시 표시, 클러스터 중심 = 묶인 단지 평균좌표, 필터 시 배율 1에서도 숫자 표시)
  - 대시보드 검색/카드/정책목록 선택 시 시군구 경계 fit + 하늘색 강조 + 레이블 표시, 다른 탭 전환 시 레이블 숨김
  - 새 사이트 홈 "지도에서 찾기" → `dashboard.html?only=explore#explore` + 대시보드 `?only=explore` 모드(단지탐색 페이지만)
  - 대시보드 헤더 로고(水ZIP) 클릭 → `index.html`(홈)
  - 새 사이트 검색 결과 드롭다운 `.item`이 파란 원으로 찌그러지던 CSS 버그 수정(`.search button` → `.search>button`), `.results` 높이 제한 해제
  - 홈 검색창: (시도 후 되돌림) 전체 단지 가나다순 목록 → **최종: 검색어가 없으면 목록을 띄우지 않음**. 빈 여백 클릭 시 입력창 포커스. blur 시 닫힘(`addEventListener('focusout')`로 변경)
  - 검색 결과 클릭 시 해당 단지 상세(`#/apartment/<kaptCode>`) 이동 (기존 동작 유지)

---

## 1. 프로젝트 구조 / 실행 / 빌드

```
C:\Users\kwater\Desktop\해커톤\              ← git 저장소 루트 (KWATER)
├─ water-living-check-national\             ← 서비스 본체
│  ├─ app\                                  ← 정적 서비스(오프라인 동작)
│  │  ├─ index.html   (299B 셸, app.js/app.css defer 로드)
│  │  ├─ app.js       (esbuild 번들 산출물; 직접 수정 금지, site-src 수정 후 빌드)
│  │  ├─ app.css      (번들 산출물)
│  │  ├─ dashboard.html  (단일 파일 대시보드: 단지탐색·지역분석·단지비교·정책지원·출처·AI추론3D)
│  │  ├─ server.js    (Node http 서버, 기본 8080, API: /api/health, /api/stats,
│  │  │                /api/search?q=&sido=&limit=&offset=, /api/apartment/<code>, /api/coverage;
│  │  │                SQLite(FTS5) DB: ../db/water_living_check.sqlite)
│  │  ├─ data\        (apartments_index.json 22,671단지, apartments.json, water_quality.json,
│  │  │                coverage.json, meta.js, water_quality_plants.json, maintenance.json …)
│  │  ├─ fonts\, models\, vendor\, site\ (site\ 는 이전 사이트, 현재 미사용)
│  │  └─ sim3d.js, *.glb, *.png …
│  ├─ site-src\       ← 새 사이트 소스
│  │  ├─ app.js       (홈/검색/라우터/페이지 렌더)
│  │  ├─ style.css    (스타일; data-badges.css 포함)
│  │  ├─ data.js      (store.idx 등 데이터 로드: initData())
│  │  ├─ visual.js, math.mjs, fallback.js, tests.mjs
│  │  ├─ package.json, package-lock.json, node_modules\ (npm install 완료, esbuild 있음)
│  │  └─ dist\        (미사용 산출물)
│  ├─ collector\, scripts\, services\, data\, docs\, blender\, python\
│  ├─ package.json    (스크립트: build:site, data, data:quality, test, start …)
│  └─ README.md       (자세한 데이터/파이프라인 설명; UTF-8)
├─ water-trust\, dashboard-materials\, 자료\, scripts\, tools\, freeze-guard\
├─ index.html, Water_Living_Check_*.md/html/pptx/pdf, water-living-check-national-offline.zip (오프라인 ZIP, 팀원이 갱신)
└─ ChatGPT_작업인수인계.md (이 문서)
```

### 빌드 (새 사이트)
```powershell
cd C:\Users\kwater\Desktop\해커톤\water-living-check-national
# 최초 1회: site-src\node_modules 가 없으면
cd site-src; npm install --no-audit --no-fund --loglevel=error; cd ..
npm run build:site      # esbuild: site-src/app.js --bundle --minify → app/app.js, app/app.css, app/fonts/*
node --check app/app.js
```
- 스크립트 정의(`package.json`):
  `node site-src/node_modules/esbuild/bin/esbuild site-src/app.js --bundle --external:*.png --minify --outfile=app/app.js --loader:.woff2=file --asset-names=fonts/[name]`
- **주의 1**: `site-src/style.css` 첫 줄 `@import "@fontsource-variable/noto-sans-kr/index.css";` → 빌드 시 `app/fonts/*.woff2`가 다시 출력됨(내용 동일, 추적 변동 없음).
- **주의 2**: `npm install` 후 `site-src/package-lock.json`의 `"name": "site-src"`(원래 `"water"`) 변경이 생김 → **`git checkout -- site-src/package-lock.json`으로 되돌릴 것** (커밋에 포함하지 않음).
- **주의 3**: 소스가 같아도 esbuild가 three.js 내부 변수명을 재생성해 `app/app.js`에 ~20줄(코드 1~2곳의 긴 라인) diff가 남음 — 무해. `git diff --stat`에서 app.js가 이상하게 큰 줄 수(300여 줄)로 보이는 건 이 때문 + 실제 변경.
- **주의 4**: `npm run build:site`는 `app/app.js`와 `app/app.css`를 항상 **함께** 다시 씀 → 번들 산출물은 소스(`site-src/app.js`, `site-src/style.css`)와 같이 커밋한다. (과거 esbuild가 없을 때는 `app/app.js`를 node 스크립트로 직접 문자열 패치한 적도 있으나, 지금은 빌드 사용 권장. 팀원 B/C도 `app/app.js`를 종종 직접 수정하므로 **빌드 전에 `git fetch`/`git pull --rebase`로 최신인지 확인**하고, 최신 소스에서 빌드해야 팀원 변경을 덮어쓰지 않는다.)

### 실행 / 확인
- 정적: `app/index.html`을 브라우저로 바로 열기(`file://`, 오프라인 동작 — 외부 CDN·네트워크 금지 원칙).
- 서버: `npm start` (http://localhost:8080). `npm test` = 스모크 테스트(41개 검사 — README 기준).
- 데이터 갱신: `npm run data` (K-apt 등 → `app/data/*.json`), `npm run data:quality` (정수장 수질 CSV → `app/data/water_quality_plants.json`).

### 자동 커밋/푸시 (매우 중요)
- 이 작업 환경은 **10분마다** `C:\Users\kwater\.kwater-autopush\push_pr.ps1`이 실행되어 작업트리의 모든 변경을 커밋(`chore: save S-Code changes`, 작성자 `S-Code <local@s-code.invalid>`)하고 `origin main`에 push 시도한다.
- 수동 즉시 반영: `powershell -NoProfile -ExecutionPolicy Bypass -File 'C:\Users\kwater\.kwater-autopush\push_pr.ps1'` → 확인: `git log --oneline -1`, `git rev-parse --short origin/main`
- 로그: `%LOCALAPPDATA%\kw-autopush\autopush.log` (충돌 시 `rebase conflict against origin/main - skipped (manual fix needed)`).
- 팀원 B/C가 같은 파일을 자주 커밋 → **충돌 시 절차**:
  `git fetch origin` → `git rebase origin/main` → 충돌 파일은 `git checkout --ours <file>`(또는 `HEAD`)로 한 뒤 소스 편집을 재적용 → `$env:GIT_EDITOR="true"; git rebase --continue` → `git push origin main`.
- 커밋 메시지는 자동 스크립트가 정하므로 `chore: save S-Code changes`로 올라감. (실제 내용 요약은 이 문서와 커밋 diff 참고)

---

## 2. 이번 세션 커밋별 변경 내역 (시간순)

| 커밋 | 시각 | 내용 |
|---|---|---|
| `aeb26bf` | 16:10 | (대시보드가 아직 `app/index.html`에 있던 시기) 목록 카드/정책 목록 클릭 시 결과와 동일하게 소속 시군구→시도 전체가 보이도록 `zoomToSearchUnit()` 사용 |
| `40bafd5` | 16:16 | 지도 레이블 기능: `.mklabels`/`.mklabel` CSS + `<div class="mklabels" id="mklabels">`, 검색어가 있으면 시군구 전체 보이게 `zoomToSearchUnit(filtered())`, 없으면 `setUnitHighlight(null)` (강조 해제) |
| `87a4ab1` | 16:30 | `gotoPage()`: 다른 탭으로 가면 레이블(`labelsBox`) 숨김(`display:none`), explore로 돌아오면 `drawMarkers()`, 툴팁 숨김 |
| `39a5db5` | 16:33 | 기본 지도(배율 1)에서 클러스터 숫자 숨김: `numTxt = (s <= 1) ? '' : …`; 범례 문구 갱신 |
| `5c0ceaf` | 16:39 | 클러스터 원 중심을 셀 중심 → **묶인 단지들의 평균 좌표**(`cc.sx/cc.n`, `cc.sy/cc.n`); 검색·필터로 좁혀진 상태(`narrowed`)면 배율 1에서도 숫자 표시 `numTxt = (s <= 1 && !narrowed) ? '' : …` |
| `872e4db` | 17:27 | 새 사이트 "지도에서 찾기" → `dashboard.html?only=explore#explore` (`dashLink()`); `dashboard.html`에 `?only=explore` 모드 추가(`body.only-explore .nav{display:none}`, `onlyExplore` 정규식, `gotoPage` 가드, 해시 강제 `explore`) |
| `2fcc5f8` | 17:33 | 대시보드 헤더 로고 `div.logo` → `<a class="logo" href="index.html">` (홈 시작화면으로 이동), hover 시 파란색, 밑줄 없음, `aria-label`/`title` 추가 |
| `4cea3ce` | 17:37 | 검색 결과 목록 `.item`이 파란 원(46px)으로 찌그러지던 버그: CSS `.search button` → **`.search>button`** (`site-src/style.css`, `app/app.css` 각 5곳) — `.search` 안의 결과 버튼에 돋보기 버튼 스타일이 걸리던 문제. `.results` `max-height:320px` → `none` (7개 목록 전체 표시) |
| `bf102e1` | 17:46 | (요청) 홈 검색창 클릭 시 전국 22,671단지 가나다순 전체 목록: `sortedIds()`(localeCompare ko), `renderAll()` 150개 배치 + 스크롤 추가 로드, form 여백 클릭 시 input.focus, focusout 정리, 로딩 전 빈 캐시 방지 |
| `8f4e949` | 17:49 | (요청) **되돌림**: 검색어가 없으면 목록을 띄우지 않음 — `show()`에서 `if(!val){ out.innerHTML=''; return }`, `renderAll`/`sortedIds`/`ALL_BATCH`/`.results.all` CSS 제거. form 여백 클릭 포커스는 유지 |

> `8f4e949` 이후 팀원 커밋: `74c0104`([DONE][C] 홈 타일 '현장에서 직접 측정' 삭제), `f6702b3`/`c95907b`([DONE][B] 수질 확인 페이지 개선 + 원격 변경 병합). `c95907b`에서 `site-src/app.js`의 `wireSearch(onPick)`·`list(..., onPick)` 파라미터가 추가됐고, `app/app.js`·`app/app.css` 번들도 그에 맞게 갱신됨. **내가 넣은 `if(!val){ out.innerHTML=''; return }`, `form.onclick`, `form.addEventListener('focusout', …)`는 최신 `site-src/app.js`에 그대로 남아 있음(확인 완료).**

> 참고로 세션 초반에 `554ff31`([DONE][C])가 새 사이트에 실제 데이터 연결(아파트 22,671·정수장 수질 39곳·공개 기록 98,372건·추론규칙 R1~R6)을 했고, `38f8998`, `92c1a66` 등은 자동저장 커밋 또는 팀원 작업. 새 사이트는 `site-src` → `app/` 빌드 구조이고 오프라인 ZIP(`water-living-check-national-offline.zip`)은 팀원이 따로 갱신한다.

---

## 3. 현재 최종 동작 사양

### 3.1 새 소비자 사이트 (`app/index.html` → `site-src/app.js`)

**(a) 홈 검색창 `form.search`** — `site-src/app.js` `wireSearch()` (약 52~60행)
```js
function wireSearch(onPick){let form=$('.search'),input=form.querySelector('input'),out=$('.results')
 function show(){let val=input.value.trim()
  if(!val){ out.innerHTML=''; return }   /* 검색어가 없으면 목록을 띄우지 않는다 */
  let arr=searchHits(val);list(out,arr,arr.some(id=>pName(id)===val)?'':val,onPick)}
 input.onfocus=input.oninput=show
 /* 검색창(form)의 빈 여백을 클릭해도 입력창에 포커스가 가게 한다. 결과 목록 클릭은 제외 */
 form.onclick=e=>{if(e.target.closest('.results'))return;if(e.target!==input)input.focus()}
 form.onsubmit=e=>{e.preventDefault();if(!input.value.trim()){show();return}show();out.querySelector('button')?.click()}
 form.addEventListener('focusout',()=>setTimeout(()=>{if(!form.contains(document.activeElement))out.innerHTML=''},160))}
```
- 동작: **검색어 없으면 목록 없음**(클릭/포커스/제출 모두). 입력하면 `searchHits(val, limit=7)` 결과(최근검색·관심·가상 샘플 중 매칭 + `store.idx` 22,671단지의 `name + sido + sigg + road` 정규화 매칭, 최대 7개) + 마지막에 `'<입력값>' 직접 등록` 버튼. 결과 클릭 → `choose(id)` → `#/apartment/<id>`. 바깥 클릭(blur) → 목록 비움.
- `searchHits`: `norm()=replaceAll(' ','').toLowerCase()`, 매칭은 부분 문자열 `includes`.
- CSS: `.search{position:relative;…}` / `.results{position:absolute;top:108%;left:0;width:100%;font-size:16px;max-height:none;overflow:auto;background:white;border-radius:18px;box-shadow:0 10px 36px #0c244531}` / `.results:empty{display:none}` / 돋보기 버튼 전용 스타일은 **`.search>button`**(파란 원형, `.search button` 금지 — 결과 `.item`이 원으로 찌그러짐).
- 홈 "지도에서 찾기" 버튼: `const dashLink=(text,cls='blue')=>'<a class="'+cls+'" href="dashboard.html?only=explore#explore">'+text+'</a>'` (site-src/app.js 12행 부근). `home()`에서 `${dashLink(ico('map')+'지도에서 찾기')}`.
- 데이터 로딩: `initData()`(site-src/data.js)가 `data/apartments_index.json`(rows: `[id, name, sido, sigg, road]`, 22,671행) → `store.idx`, `store.idxByCode`(Map). 로딩 전에는 `store.idx`가 비어 있고, 완료 시 `render()` 재호출됨.
- 라우터: `location.hash` 기반 `#/`, `#/apartment/<code>`, `#/compare` 등. `render()`가 `route`에 맞는 페이지 함수 실행.

**(b) 기존에 있던 그 외 동작(참고)**
- 홈 히어로: "이사하기 전, [마스코트] 우리 집 물부터 확인하세요." (`mascot.png`), "우리 집과 비교하기" + "지도에서 찾기".
- `home()` 타일: 팀원 C/B가 최근 수정 중(2열 2타일: 물이 잘 나올까요? / 지금 집보다 좋을까요? → 아래 `grid tri`로 수질과 녹물 확인·배관과 저수조 관리 등). 이 영역은 팀원이 계속 손대므로 내가 임의로 바꾸지 말 것.
- `.results` 목록 항목 버튼은 `button.item` (display:flex, column, padding 15px, border-bottom) — `.search>button` 변경으로 정상 폭 복원됨.

### 3.2 대시보드 (`app/dashboard.html`)

- 헤더: `<a class="logo" href="index.html" aria-label="水ZIP — 홈 시작화면으로 이동" title="홈 시작화면으로">` (614행 부근). CSS `.logo{…text-decoration:none;cursor:pointer}`, `.logo:hover .wm-main,.logo:focus-visible .wm-main{color:var(--blue)}`.
- 탭 6개: `#nav` 버튼 `data-pg="explore|region|compare|policy|source|sim3d"`, 키보드 1~6 = 각 탭.
- **`?only=explore` 모드** (새 사이트 '지도에서 찾기' 진입용):
  - CSS (33행 부근): `body.only-explore .nav{display:none}`
  - JS (956행 부근): `var onlyExplore = /[?&]only=explore(?:&|$)/.test(location.search); if(onlyExplore) document.body.classList.add("only-explore");`
  - `gotoPage(pg){ if(onlyExplore && pg !== "explore") return; … }`
  - 딥링크 해시 처리: `if(onlyExplore) _h = "explore";` → 다른 해시(`#region` 등)여도 explore 고정
  - 일반 `dashboard.html`(파라미터 없음)은 6탭 모두 정상 동작.
- **지도 마커/클러스터 정책**:
  - `sigLevelZoom()` (1331행): 가장 큰 시군구 하나가 화면에 다 들어오는 배율(대략 s ≥ 3.645)을 계산·캐시(`_sigMinZoom`).
  - `_drawMarkers()` (1453행): `var narrowed = !!(state.q.trim() || state.sido || state.sgg || state.age || state.sale || state.favOnly);` → `if (s < sigLevelZoom() && !narrowed) { gMarkers.innerHTML=""; if(labelsBox) labelsBox.innerHTML=""; return; }` (1466~1471행) → **기본 전국 보기에선 원/점/숫자 없음**.
  - 클러스터: 셀 44px(`useCluster = s < 16 || inView.length > 900`), 원 중심 = **묶인 단지 평균 좌표** `var cx = cc.sx / cc.n, cy = cc.sy / cc.n;` (1509행), 숫자 텍스트 `var numTxt = (s <= 1 && !narrowed) ? '' : …` (1519행).
  - 개별 점(`useCluster` 아닐 때): 선택 단지 halo + dot.
- **검색/선택 시 강조·레이블**:
  - `setUnitHighlight(hl)` (1138행), `zoomToSearchUnit(items)` (1390행): 소속 시군구가 1개면 시군구 경계로 fit + 하늘색 강조(`hl={level:"sig",code}`), 시군구 여러 개·시도 1개면 시도 fit, 그 외 강조 없음.
  - 검색 입력 핸들러(1003행 부근): `if(v.trim()) zoomToSearchUnit(filtered()); else setUnitHighlight(null);` / 목록 카드 클릭(1058행)도 `zoomToSearchUnit([apt])` / 정책 목록 `[data-goto]` 클릭(1924행)도 `gotoPage("explore")` 후 `select(code); zoomToSearchUnit([apt])`.
  - 레이블: `#mklabels` (`.mklabels` 컨테이너), `renderDotLabels(dotPos, want)` (1567행) — 선택/검색어가 있을 때(`wantLbl = (state.sel || state.q.trim()) ? labelCodes() : {}`, 1533행) 개별 점 위치에 `.mklabel`(남색 말풍선, `b` 제목 + 상세, `.below` 변형) 표시.
  - 탭 전환: `gotoPage()` (964행) `if(labelsBox){ labelsBox.style.display = (pg === "explore") ? "" : "none"; } if(pg === "explore") drawMarkers(); else if(tip) tip.style.display = "none";` → 다른 탭 가면 레이블/툴팁 숨김, explore 돌아오면 다시 그림.
  - 레이블/툴팁 표시 기준은 `state.q`/`state.sel` 상태에 의존. `labelsBox`는 1551행 `var labelsBox = $("#mklabels")`.

---

## 4. 데이터 관련 확인 사실 (사용자 질문에 답변했던 내용)

- **대시보드 지역분석 `#qSido` 선택지(시도 목록) 출처**: `app/data/meta.js`의 `WLC_META.coverage.waterQuality.bySido` (구 사이트에서는 `site/pages-quality.js`) — 즉 **K-water 법정수질검사결과(먹는물 정수장)** 데이터 기반 시도별 정수장 수질 정보이며, 세대 수질이 아니라 **정수장 평균**임(화면 문구에도 "정수장 평균(지역 참고)"으로 표기).
- 새 앱은 `app/data/water_quality.json`의 `bySido` 사용. 정수장 상세: `app/data/water_quality_plants.json` ← `npm run data:quality` (`scripts/build_water_quality_details.js`)가 소스 CSV에서 생성.
- **원천 데이터**:
  - `water-living-check-national/data/refined/water_quality_plants_2025.json` (정수장 39곳 · 468행)
  - 원본 CSV: `C:\Users\kwater\Desktop\해커톤\자료\한국수자원공사_법정수질검사결과_먹는물_정수장_20251231.csv` (5,200행), `dashboard-materials\…_2025년.csv`, `water-trust\data\raw\…_2025년.csv`
- 프로젝트 수치(README 기준, 2026-12-30): 전국 아파트 단지 **22,671곳**(시도 16 / 시군구 코드 255, 상세 22,670곳 99.9%), 좌표(WGS84) 99.2%, 세대수 합 12,664,479세대, **수도시설 공개 기록(계약·입찰 키워드) 105,849건 · 연결 단지 16,296개(71.8%) · 미매칭 5,013건**, 정수장 수질 39곳(2025년·8개 시도, 단지 수질 아님), 급수방식 0%(K-apt 미제공), 추론 규칙 R1~R6, `npm test` 41개 검사. (팀원 C 커밋 메시지에는 공개 기록 98,372건으로 적힌 시점도 있음 — 수치는 데이터 갱신 시점에 따라 다를 수 있으니 문서 수정 시 README·coverage.json을 기준으로 할 것)
- 백엔드(기존 `app/server.js`): Node 표준 `http` 서버( 외부 패키지 없이 오프라인 동작 ), 정적 서빙 + SQLite(`db/water_living_check.sqlite`, FTS5) API. 새 기능 제안 시 "오프라인·외부 CDN 금지" 원칙 유지.

---

## 5. 작업 규칙 · 주의사항 (반드시 유지)

1. **한국어로 답변**. 응답은 간결하게, 변경 파일 경로 명시, 확인 결과 요약, 커밋 해시·push 결과 보고.
2. **오프라인 `file://` 실행 가능해야 함. 외부 CDN/원격 스크립트·폰트 금지.** (폰트는 `@fontsource-variable/noto-sans-kr` 번들 → `app/fonts/*.woff2`)
3. **변경 후 즉시 커밋·push**: `push_pr.ps1` 실행 → `git log --oneline -1` / `git rev-parse --short origin/main` 확인. (자동 10분 푸시도 있음)
4. **소스-빌드 동기화**: `site-src/*` 수정 → `npm run build:site` → `app/app.js`·`app/app.css`도 함께 변경됨. `site-src/package-lock.json` name 변경은 되돌리기. 빌드 전 최신 `origin/main`인지 확인(팀원이 `app/app.js`를 직접 고치는 경우 있음).
5. **팀원 B/C와 동시 편집 충돌 잦음**(`app/app.js`, `app/app.css`, `site-src/app.js`, `site-src/style.css`, `app/dashboard.html`, `app/data/*`). rebase 충돌 시 상대 변경을 살리고 내 변경을 재적용. 팀원이 손댄 영역(홈 타일 구성, 수질 페이지 등)은 건드리지 말 것.
6. **이 브라우저 환경 특이점** (테스트 시 혼동 주의):
   - 페이지 내 `form.onfocusout = fn` 프로퍼티 핸들러가 동작하지 않음 → **`form.addEventListener('focusout', …)` 사용** (우리가 이렇게 고침).
   - `file://...?q=` 형태 URL은 `oc-preview://…`로 바뀌며 쿼리가 유실될 수 있음.
   - 브라우저 평가(evaluate) 시 페이지 데이터 로딩(`initData`)이 끝나기 전엔 목록이 비어 보이고, 로딩 완료 시 `render()`가 홈을 다시 그려 DOM 노드가 교체됨 → 테스트는 `form`/`input`/`results`를 매 단계 다시 쿼리하거나 데이터 로딩 후 실행. (검색 결과에 실데이터가 나오는지로 로딩 판정)
   - eval 스크립트 안에서만 `setTimeout` 사용 가능(바깥 코드모드에는 없음).
7. `dashboard.html`은 단일 파일(인라인 CSS/JS). 수정 시 라인 번호는 위 3.2 참고. `only=explore` 모드·일반 모드 둘 다 회귀 확인할 것.
8. `data/apartments_index.json` rows 형식: `[kaptCode, 단지명, 시도, 시군구, 도로명주소]` (22,671행, 원본 순서는 가나다순 아님).

---

## 6. 검증 체크리스트 (회귀 테스트)

**새 사이트 (`app/index.html`)**
- [ ] 검색창 빈 상태에서 여백/입력창/검색버튼 클릭 → `.results` 비어 있음(`display:none`), 페이지 이동 없음, 입력창에는 포커스.
- [ ] `은마` 입력 → 결과 6개(최대 7개) 표시, 각 항목은 전체 폭 행(파란 원 아님, border-radius 0, 투명 배경).
- [ ] 입력 지우면 목록 바로 사라짐 / 바깥 클릭 시 목록 닫힘.
- [ ] 결과 항목 클릭 → `#/apartment/<kaptCode>` 상세로 이동, 제목이 단지명.
- [ ] 홈 "지도에서 찾기" 클릭 → `dashboard.html?only=explore#explore`.
- [ ] 콘솔 오류 없음.

**대시보드 (`app/dashboard.html`)**
- [ ] 로고(水ZIP) 클릭 → `index.html`.
- [ ] 기본 `dashboard.html#explore`: 전국 보기 기본 상태에서 지도에 원/점/숫자 없음.
- [ ] 시군구 단위까지 확대 → 시군구 단위 묶음 원 + 단지 수 표시(원 위치 = 묶인 단지 평균 좌표).
- [ ] 필터(시도/시군구/연식/분양/관심 등)로 좁히면 배율 1에서도 숫자 표시.
- [ ] 검색(`은마아파트`) 또는 목록 카드/정책목록 선택 → 시군구 경계로 fit + 하늘색 강조 + 레이블(`#mklabels .mklabel`) 표시, 검색어 지우면 강조 해제.
- [ ] 다른 탭(2~6)으로 전환 → 레이블/툴팁 숨김, explore로 돌아오면 다시 표시.
- [ ] `?only=explore`: 상단 탭 숨김, `gotoPage`로 다른 페이지 전환 불가(키보드 2~6, 비교함 버튼 등), 해시가 `#region` 등이어도 explore 유지.
- [ ] 일반 `dashboard.html`(파라미터 없음)은 6개 탭 모두 정상.
- [ ] 콘솔 오류 없음.

---

## 7. 그대로 붙여넣을 프롬프트(제안)

> 아래는 내 K-water 해커톤 프로젝트 "Water Living Check(水ZIP)"의 작업 인수인계 문서야. 저장소는 https://github.com/te5695-bot/KWATER (현재 main = c95907b), 로컬 경로는 C:\Users\kwater\Desktop\해커톤 이야. 이 문서를 숙지한 뒤 내 다음 요청을 이어서 도와줘. 특히 새 사이트는 `site-src/`(소스) → `npm run build:site` → `app/app.js`·`app/app.css`(번들) 구조이고, 대시보드는 `app/dashboard.html` 단일 파일이야. 오프라인 file:// 동작·외부 CDN 금지 원칙과 지금까지의 동작 사양(섹션 3), 주의사항(섹션 5), 회귀 체크리스트(섹션 6)를 지켜 줘.
>
> --- (여기에 이 문서 전체를 붙여넣기) ---
