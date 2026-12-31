-- 001_data_versions.sql — 운영 DB(db/app.sqlite, WAL) 초기 스키마
-- 공개 데이터 스냅샷 발행 이력(data_versions)만 보관한다.
-- 사용자 데이터(기기 토큰·측정 기록·관심 단지·최근 검색) 테이블은 두지 않는다(개인정보 미수집).

CREATE TABLE IF NOT EXISTS data_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  published_at TEXT NOT NULL,
  data_version TEXT,
  coverage_json TEXT,
  note TEXT
);
