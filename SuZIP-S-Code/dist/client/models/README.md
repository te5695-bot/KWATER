# app/models — Blender(bpy) 생성 GLB 보관 폴더

> **현재 상태: 빈 폴더(파일 없음).** 이 저장소에는 Blender를 실제로 실행해 만든 `.glb` / `.blend` 파일이 **아직 없습니다.**
> `blender/generate_models.py`는 Blender가 설치되지 않은 환경에서 **작성만** 한 스크립트이며 **실행·문법 모두 미검증**입니다.

## 앱은 GLB 없이도 정상 동작
- `app/index.html`의 6개 3D 장면(샤워기·아파트·비교·물통·배관·사례)은 모두 **절차적 Three.js 모델**로 먼저 그립니다.
- GLB는 「AI 추론·3D > 아파트 급수구조」 화면의 **[Blender GLB 보기]** 버튼을 눌렀을 때만 `models/apartment.glb`를 교체 적용합니다.
- `file://`로 열면(오프라인 ZIP) 브라우저 보안상 GLB를 불러오지 못하므로 절차 모델을 유지하고 안내 문구를 띄웁니다.
- 로컬 서버(`npm run serve` → `http://localhost:8080/`)로 열면 `apartment.glb`가 있을 때만 실제 GLB로 바뀝니다.

## GLB를 만들려면 (Blender 3.6 LTS / 4.x)
```powershell
# 프로젝트 루트(water-living-check-national)에서
blender --background --python blender/generate_models.py
# 또는
npm run models
```
- 산출물(스크립트 기준): `app/models/apartment.glb`, `bathroom.glb`, `shower.glb`, `pipe.glb`, `tank.glb`, `pump.glb` + `blender/*.blend` 4개
- 옵션: `-- --floors 15 --out-glb app/models --out-blend blender --skip-blend`
- 앱이 GLB 버튼으로 실제 사용하는 파일은 현재 `apartment.glb` 하나입니다(나머지는 향후 교체용).

## 주의
- 생성 스크립트는 **가상 치수**의 대표 모델이며 실제 단지 도면·배관 배치가 아닙니다.
- GLB를 커밋한 뒤에는 이 README의 첫 줄(현재 상태)을 실제 파일 목록으로 바꿔 주세요.
- Blender 미실행 파일은 완료로 표시하지 않습니다(프로젝트 규칙).
