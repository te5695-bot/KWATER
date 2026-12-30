# KWATER — Water Living Check (K-water AI 체험형 인턴 해커톤)

전국 공동주택(K-apt 공개데이터 22,671단지) 물관리 정보를 확인하는 **소비자 웹서비스(Water Living Check)** + 국내 실증사례 기반 AI 수압 추론 · Three.js 3D 시뮬레이션 저장소입니다.

> **다른 AI(ChatGPT 등)로 작업을 옮길 때**: 루트의 [`ChatGPT_인수인계.md`](ChatGPT_인수인계.md) 한 파일만 있으면 됩니다(현재 상태·구조·명령어·규칙·남은 일 + 붙여넣을 시작 프롬프트 포함).

## 바로 실행 (Node 기반 · 설치·인터넷 불필요)

1. 저장소를 받습니다(클론 또는 Code → Download ZIP). Node 22.5 이상만 있으면 됩니다(외부 패키지 설치 불필요).
2. **Node 서버로 실행(권장)**: `cd water-living-check-national && npm start` → http://localhost:8080
   - 소비자 사이트(외부 구현 그대로 적용, 해시 라우팅): `#/` 홈 · `#/search` 아파트 찾기 · `#/map` 지도 · `#/experience` 3D 물줄기 체험 · `#/experience/simultaneous` 동시 물 사용 체험 · `#/compare` 물줄기 비교 · `#/quality` 수질 확인 · `#/facility` 급수시설 3D · `#/measure` 직접 측정 · `#/analysis` 확인할 점 · `#/sources` 출처/계산 기준 · `#/favorites` · `#/recent` · `#/apartment/<이름>`
   - 구현 소스(수정·재빌드용): `water-living-check-national/site-src/` (Blender `.blend`·`models.py`·GLB 포함)
   - 데이터 갱신: `npm run data` (새 자료는 `water-living-check-national/data/incoming/` 에 넣으면 반영) · 명세 [`docs/데이터_연결_명세서.md`](water-living-check-national/docs/데이터_연결_명세서.md)
   - `npm test`(30개 검사 스모크 테스트) · `npm run dev`(자동 재시작) · `PORT=3000 npm start`
   - 기존 대시보드는 `http://localhost:8080/dashboard.html` 로 보존
3. (선택) 파일로 바로 열기: `water-living-check-national/app/index.html` 더블클릭 → 해시 라우팅(`#/search`)으로 동일하게 동작합니다(`file://` 오프라인 호환).
4. (선택) 오프라인 배포 zip: `powershell -ExecutionPolicy Bypass -File scripts/make_offline_zip.ps1` → `dist/water-living-check-national-offline.zip`

> `AI 추론·3D` 탭: 기본 화면은 **「Premium Water Digital Twin」 실시간 3D 체험 6장면** — 1. 욕실 샤워기 체험(중력 포물선·바닥 튀김·공급 중단 잔수) · 2. 아파트 급수구조(외벽·옥상 물탱크·지하 저수조·펌프·입상관·분기관·계량기·감압밸브, 회전·줌·층 선택·투명도·단면·시설 클릭) · 3. 물줄기 비교(A 12 / B 6 L/min 가상 예시, 좌우 동시·슬로모션·물통) · 4. 투명 물통(유량 × 실제 경과초 ÷ 60, 유량 0 → 충전 불가) · 5. 배관 절개 3상태 + Darcy–Weisbach · 6. 국내 사례 CASE01~03 3D 설명 도식. 바로 열기: `app/index.html?x3=apartment&apt=A36784101#sim3d` (장면 `shower|apartment|compare|tank|pipe|cases`). 기존 ①~⑥ 상세 분석(물 나오는 모습 3D · 2D 수압 추론 도식 · 수질 경로 · 단지 비교 · 사례·검증)은 화면 아래 **"기존 상세 분석 펼치기"** 를 펼치면 그대로 나옵니다. (3D 모델은 Blender GLB 없이 절차적 Three.js로 동작하며, Blender 생성 스크립트 `blender/generate_models.py`는 **작성만·미실행**입니다.) — 현황과 다음 할 일은 [`진행상황.md`](진행상황.md), 상세는 [`water-living-check-national/docs/AI_추론_3D_시뮬레이션.md`](water-living-check-national/docs/AI_추론_3D_시뮬레이션.md) 참고.

## 문서

| 문서 | 내용 |
|---|---|
| [`진행상황.md`](진행상황.md) | **현재 상태 보드**(팀별 완료/진행/미착수, 이슈, 다음 할 일) |
| [`인수인계.md`](인수인계.md) | 다른 PC·다른 팀이 이어받을 때 필요한 실행법·원칙·사례 원문 대조·다음 단계 |
| [`팀_협업_가이드.md`](팀_협업_가이드.md) | 3개 팀 동시 작업 규칙(trunk 기반, 체크포인트 스크립트, 담당 범위, 충돌 해결) |
| [`훅_및_배포_가이드.md`](훅_및_배포_가이드.md) | **충돌·덮어쓰기 방지 git 훅**(`.githooks/`), 전역 설치 절차, push 시 GitHub Pages 자동 배포 |
| [`water-living-check-national/README.md`](water-living-check-national/README.md) | 대시보드 상세 사용법·데이터 갱신·한계 |
| [`water-living-check-national/docs/`](water-living-check-national/docs) | 확보율·품질 보고서, 데이터 출처·기준연도, 데이터 사전, API 연동 설명서, 스크린샷 |

## 팀 협업 (3팀 동시 작업)

```powershell
# 최초 1회 (PC마다)
powershell -ExecutionPolicy Bypass -File scripts/setup_repo.ps1 -Name "담당자" -Email "you@example.com"
# 작업 시작
powershell -ExecutionPolicy Bypass -File scripts/sync.ps1
# 체크포인트(작업 30분마다 권장) — WIP 커밋 → rebase → push(자동 재시도)
powershell -ExecutionPolicy Bypass -File scripts/checkpoint.ps1 -Team C -Message "3D 탭 index.html 연결"
```

- macOS/Linux: `bash scripts/sync.sh`, `bash scripts/checkpoint.sh C "메시지"`
- 팀 A=데이터·수집·DB / 팀 B=대시보드 UI·서버·패키징 / 팀 C=AI 추론·3D·검증 (자세한 소유 범위는 [`팀_협업_가이드.md`](팀_협업_가이드.md))
- push 시 GitHub Actions(`.github/workflows/repo-check.yml`)가 협업 파일·JS 문법·JSON·필수 데이터를 자동 검사합니다.

## 폴더 안내

```
water-living-check-national/   전국 대시보드 프로젝트 (app/, app/exp/(새 3D), app/shaders/, app/models/(GLB 없음·README만), blender/, collector/, data/, docs/, python/, db/)
Water_Living_Check_*.md|html   이전 단계 기획·기안·발표 자료
tools/, water-trust/, freeze-guard/, dashboard-materials/, 자료/   이전 산출물·수집 자료
scripts/                       팀 협업 스크립트 (sync / checkpoint / setup_repo / make_offline_zip)
진행상황.md · 인수인계.md · 팀_협업_가이드.md   협업 기준 파일
```
