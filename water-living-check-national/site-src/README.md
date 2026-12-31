# 편집용 소스

프로젝트 루트의 README.md를 먼저 참고하세요. 실행용 정적 파일은 ../app/에 포함되어 있습니다.

- app.js / style.css: 메인 화면, 통합 검색, 물줄기 비교, 수질 확인의 원본
- state.mjs: `localStorage['wlc3']` 상태 스키마 버전(v2)·기본값·구버전 마이그레이션·`wlc3.bak` 백업 (관심 단지·최근 검색·측정 기록은 브라우저에만 저장, 서버 전송 없음)
- ui.js: 화면 공통 헬퍼(`esc`·`fmt`·`bdg`·`BADGE` 6종·`MSG`·`kv`·`link`·`btn`)
- data.js: 정적 JSON 로더 + 공개 읽기 API 계층(`api.request` 타임아웃·오류 처리, `loadOnce`) — 공개 읽기 전용, 사용자 데이터 전송 없음
- math.mjs / tests.mjs: 계산 및 테스트(계산 10 + 상태 8 = 18 checks)
- visual.js / fallback.js: 3D 및 WebGL 미지원 시 시각화
- models.py / *.blend: 원본 모델 (재생성 시 기존 3D 파일 덮어쓰기 주의)

아파트 지도: ../app/dashboard.html
기타 건물 지도: ../app/property-map.html, property-map.js, property-map.css

실제 세대 측정값은 연결 자료에 없을 수 있으며 임의 유량을 자동 적용하지 않습니다.
