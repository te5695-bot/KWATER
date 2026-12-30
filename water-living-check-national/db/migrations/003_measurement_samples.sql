-- 003_measurement_samples.sql — 측정 표본(samples) 저장 (공통 기반 B8 서버)
--  - 직접 측정(#/measure)의 3회 표본 유량(0.1~100 L/min)을 JSON 배열 문자열로 보관한다.
--  - 표본이 없으면 NULL(기존 기록과 호환). 대표 유량은 기존처럼 flow_lpm(서버 재계산값)을 쓴다.

ALTER TABLE measurements ADD COLUMN samples_json TEXT;
