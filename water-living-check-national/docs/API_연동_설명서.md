# API 연동 설명서 — Water Living Check (전국 공개데이터판)

이 문서는 **어떤 데이터를 어떤 방법으로 가져왔고, 무엇이 인증키 때문에 비어 있으며, 키를 받으면 어디를 채워야 하는지**를 정리합니다.
기준일: 2026-12-30 (K-apt 조회 기준월 `202612`).

---

## 1. 인증 없이 실제로 수집한 것 (K-apt 공개 웹)

K-apt(공동주택관리정보시스템, https://www.k-apt.go.kr)의 **공개 웹 화면이 사용하는 요청을 그대로** 사용했습니다. 로그인·인증키는 필요 없지만 세션(쿠키)과 CSRF 토큰이 필요합니다.

### 1.1 공통 절차 (`collector/lib/kapt_client.js`)

| 단계 | 요청 | 비고 |
|---|---|---|
| 1 | `GET /web/main/index.do` | 쿠키 + `_csrf` 획득 |
| 2 | `POST /cmmn/knewMapView.do` `{go_url:"/kaptinfo/openkaptinfo.do", _csrf}` | 화면 컨텍스트 로딩, `_csrf` 재발급 |
| 3 | 업무 요청 (아래 표) | `_csrf` 포함, 세션 만료 시 JSON 대신 HTML(또는 보안문자 페이지)이 오면 재발급 후 재시도 |

- 세션은 약 1분 내외로 만료되어 클라이언트가 **35초마다 자동 재발급**합니다.
- 요청 간 최소 간격(`minDelay`)을 두고, 실패 시 지수 백오프로 최대 5회 재시도합니다. 보안문자 페이지 감지 시 `SESSION` 오류로 처리해 세션을 다시 받습니다.
- 수집 결과는 `data/raw/kapt/*.jsonl` 에 append 하고, 진행 마커(`*.done`, `bjd_done.txt`, `maint_done.txt`)로 **중단 지점부터 재개**합니다.

### 1.2 사용한 요청

| 데이터 | 요청 | 주요 파라미터 | 결과 파일 | 단계 스크립트 |
|---|---|---|---|---|
| 법정동 트리 | `POST /cmmn/bjd/getBjdList.do` | `bjdCode`, `bjdGbn=SIDO\|SGG\|EMD` | `data/raw/kapt/bjd_tree.json` | `01_collect_kapt_list.js` |
| 전국 단지 목록 | `POST /kaptinfo/getKaptList.do` | `bjdCode`(8자리, 읍면동 5,067개), `searchDate:"202612"`, `kaptDuty:"ALL"` | `kapt_list_raw.jsonl` (22,671단지) | `01_collect_kapt_list.js` |
| 단지 상세(우리단지 기본정보) | `POST /cmmn/selectKapt.do` (HTML) | `go_url:"/kaptinfo/openkaptinfo.do"`, `bjd_code`, `kapt_code`, `search_date:"202612"` | `kapt_detail_raw.jsonl` | `02_collect_kapt_detail.js` |
| 수의계약 결과 | `GET /bid/privateContractList.do` → `POST /bid/privateContractListAjax.do` | `pcTitle=키워드`, `dateStart/dateEnd`(연도별 4구간), `pageSelect=100`, `pageNo` | `maintenance_raw.jsonl` | `03_collect_kapt_maintenance.js` |
| 입찰공고 | `GET /bid/bidList.do` → `POST /bid/bidListAjax.do` | `bidTitle=키워드`, `type:"4"`, `searchBidGb:"bid_gb_1"`, `dateStart/dateEnd`, `pageSelect=100`, `pageNo` | `maintenance_raw.jsonl` | `03_collect_kapt_maintenance.js` |
| 행정구역 경계(지도) | `GET /knew/js/geojson/TL_SCCO_SIG.js`, `TL_SCCO_CTPRVN.js` | - | `data/raw/geo/*.js` → `app/data/map_kr.js` | `04_build_geo.js` |

**키워드(19개)** — 급수배관, 수도배관, 급수관, 노후관, 저수조, 물탱크, 고가수조, 지하저수조, 부스터펌프, 가압펌프, 급수펌프, 수도계량기, 동파, 보온, 누수, 녹물, 배관세척, 수질검사, 급수설비
**기간** — 2023-01-01 ~ 2026-12-30 (연도별 4구간). 쿼리당 최대 40페이지(`MAINT_MAX_PAGES`)까지만 수집하므로, 결과가 4,000건을 넘는 키워드(예: 누수·보온 등)는 **최신순 앞부분만** 확보됩니다(한계, 보고서 참고).

### 1.3 K-apt에서 확인한 한계

- K-apt 공개 화면에는 **급수방식, 최고층, 건물구조가 없습니다.** → 급수방식 확보율 0%로 표시.
- 단지 목록 `kaptUsedate`는 연월(YYYYMM), 상세의 `useDate`는 일자(YYYY-MM-DD)까지 제공됩니다.
- 수의계약/입찰공고는 **계약 체결(또는 입찰공고) 기록**이며 "공사 완료"가 아닙니다. 대시보드에서도 `계약체결` / `입찰공고` 단계로만 표시합니다.

---

## 2. 인증(공공데이터포털 활용신청)이 필요한 것

아래는 **이 저장소를 만든 환경에서 확보하지 못한 데이터**입니다. 대시보드에는 "미확보"로 표시되고, 임의 값으로 채우지 않았습니다.

| 데이터 | data.go.kr 번호 | 제공 형태 | 필요한 것 | 키를 받으면 채울 곳 |
|---|---|---|---|---|
| 국가상수도 단수 및 동파 | 15118069 | 파일(CSV) | 로그인 + 보안문자 입력 후 다운로드 | `regional_outages`, `regional_freezing` |
| 수도계량기 동파 정보 분석 | 15117811 | 파일 | 로그인 + 보안문자 | `regional_freezing` |
| 공동주택 단지 기본정보 | 15073271 | 파일 | 로그인 + 보안문자 | `apartments`(급수방식·건물구조·최고층 등 보강) |
| 공동주택 기본정보 OpenAPI | 15058453 | OpenAPI | 인증키 | `water_facilities.supply_type` |
| 공동주택 단지목록 OpenAPI | 15057332 | OpenAPI | 인증키 | `apartments` 교차검증 |
| 건축HUB 공동주택 기본정보 | 15134735 | OpenAPI | 인증키 | `apartments` 보강 |
| 상수도 시설(정수장 등) | 15089952 | 파일/OpenAPI | 인증키 | `water_facilities`(지역 시설) |
| 상수도 법정수질(급수과정) | 15090339, 15093986 | 파일/OpenAPI | 인증키 | `water_quality` (검사지점 단위) |
| 수도꼭지 수질검사 | 15093931 | 파일/OpenAPI | 인증키 | `water_quality` (검사지점 단위) |
| 정수장 법정수질검사 | 15093930 | 파일 | (이미 확보한 2025년 파일과 동일 계열) | `water_quality` — **현재 39개 정수장 2025년 결과만 수록** |
| 기상청 ASOS/AWS/단기예보 | 예: 15057234, 15084084 | OpenAPI | 인증키 | `weather` |
| KOSIS 국가통계 | kosis.kr/openapi | OpenAPI | 인증키 | 지역 통계 보강(현재 DB 테이블 없음) |
| LH·마이홈, SH, GH 공공임대 단지 | 포털별 | 파일/OpenAPI | 인증키·로그인 | `apartments` 보강 |

> data.go.kr **파일데이터**는 로그인 후 보안문자를 입력해야 다운로드되므로 자동 수집이 불가능했습니다. **OpenAPI**는 인증키만 있으면 호출 가능하지만, 이 환경에서는 인증키가 없어 호출하지 않았습니다.

### 2.1 인증키 발급 절차

1. https://www.data.go.kr 회원가입 → 원하는 데이터 상세 페이지에서 **활용신청**.
2. 마이페이지 → 데이터활용 → **일반 인증키(Decoding)** 확인.
3. 환경변수 설정 (PowerShell):
   ```powershell
   $env:DATA_GO_KR_KEY = "발급받은_Decoding_키"
   ```
   (Windows 시스템 환경변수로 등록해도 됩니다. 코드에는 키를 저장하지 않습니다.)

### 2.2 OpenAPI 수집 (`python/collect_public_api.py`)

```powershell
pip install -r python/requirements.txt
python python/collect_public_api.py --list
python python/collect_public_api.py --service molit_apt_basis --limit 50
python python/collect_public_api.py --service all --limit 100 --max-pages 5
```

- 한 줄 = `{"page":..,"item":{...}}` → `data/raw/api/<service>.jsonl`, 재개 마커 `<service>.done`.
- **주의**: `SERVICES` 에 적힌 End Point·파라미터 이름은 공공데이터포털 문서를 기준으로 다시 확인해야 합니다(`verified: False`). 포털에서 서비스 버전이 바뀌면 경로가 달라집니다. `endpoint` 가 빈 항목(`kwater_freeze_api`)은 활용신청 후 문서의 End Point를 채워 넣으세요.
- 이 스크립트는 **Python 이 없는 환경에서 작성되어 실행 검증을 하지 못했습니다.** 구조(재시도·재개·JSON/XML 파싱)만 제공합니다.

### 2.3 파일데이터 반입 (`python/import_external.py`)

```powershell
# 테이블·컬럼 확인
python python/import_external.py --schema

# 예: 동파분석 파일을 regional_freezing 에 적재
python python/import_external.py --table regional_freezing --file incoming/freezing.csv `
    --map "시도=sido,연도=year,동파계량기수=frozen_meters,동파급수관수=frozen_pipes" `
    --set "source=K-water 15117811 (2023-2025)" --set "status=확보" --replace

node collector/05_build_dataset.js   # 대시보드 데이터 재생성
```

- CSV(utf-8-sig/cp949), XLSX(`openpyxl`), JSON(객체 배열) 지원.
- 현재 대시보드의 확보율 화면은 `regional_outages`, `regional_freezing`, `weather` 테이블을 **아직 읽지 않습니다.** 적재 후 `05_build_dataset.js` 의 `coverage` 계산부를 확장해야 화면에 반영됩니다.

---

## 3. 재수집 · 재개 명령

```powershell
cd water-living-check-national
npm install                               # proj4 (좌표 변환) 만 필요

$env:KAPT_DELAY_MS="100";  node collector/01_collect_kapt_list.js      # 전국 목록 (재개: bjd_done.txt)
$env:DETAIL_WORKERS="4"; $env:DETAIL_DELAY_MS="200"; node collector/02_collect_kapt_detail.js   # 상세
$env:MAINT_DELAY_MS="700"; node collector/03_collect_kapt_maintenance.js                       # 공사이력 키워드
node collector/04_build_geo.js            # 지도 (map_kr.js)
node collector/05_build_dataset.js        # DB·CSV·대시보드 데이터
node app/server.js                        # (선택) 로컬 서버 http://localhost:8080
```

### 3.1 트래픽 예절

- K-apt는 공개 화면이지만 운영 기관 서버입니다. `minDelay`(기본 350~700ms)를 낮추지 말고, 워커 수는 4 이하로 유지하세요.
- 보안문자 페이지가 뜨면 즉시 중단하고 몇 시간 뒤 재개하세요(스크립트는 `SESSION` 오류로 처리 후 백오프).
- 수집 결과는 개인정보를 포함하지 않도록 설계했습니다: 담당자 이름·연락처·관리사무소 전화번호/FAX 등 개인정보를 수집·저장하지 않습니다.

### 3.2 로컬 서버 API (`app/server.js`)

| 경로 | 설명 |
|---|---|
| `GET /` | 대시보드 (`index.html`) |
| `GET /api/search?q=래미안&sido=서울특별시&limit=20&offset=0` | `apartments` + `apartments_fts`(FTS5 접두 검색) |
| `GET /api/apartment/<kaptCode>` | 단지 상세 + 유지관리 기록(최대 100건) |
| `GET /api/coverage` | `data/refined/coverage.json` |

FTS5 토크나이저는 `unicode61`(형태소 분석 없음)이라 **접두 검색**으로 동작합니다(`래미안` → `"래미안"*`). 대시보드 자체는 `file://` 로 열어도 동작하며(JSON 대신 `app/data/*.js` 전역 변수 로드), 서버는 인터넷 없이 검색 API를 함께 쓰고 싶을 때 선택적으로 실행합니다.
