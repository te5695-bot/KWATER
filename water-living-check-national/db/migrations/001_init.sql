-- 001_init.sql — 쓰기 DB(db/app.sqlite, WAL) 초기 스키마
-- 읽기 DB(db/water_living_check.sqlite)와 분리한다. 쓰기 DB는 사용자 측정 기록·기기 토큰·발행 이력만 보관.

-- 익명 기기 토큰 (토큰 원문은 저장하지 않고 sha256 해시만 보관)
CREATE TABLE IF NOT EXISTS devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  last_seen_at TEXT
);

-- 사용자 직접 측정 기록 (source_type = USER: 단지 공개 통계와 섞지 않는다)
CREATE TABLE IF NOT EXISTS measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  apartment_code TEXT,
  tap TEXT NOT NULL CHECK (tap IN ('욕실 샤워기', '세면대', '주방 수도꼭지')),
  temp TEXT NOT NULL CHECK (temp IN ('냉수', '온수', '혼합수')),
  open_state TEXT NOT NULL CHECK (open_state IN ('완전 개방', '부분 개방')),
  use_state TEXT NOT NULL CHECK (use_state IN ('단독 사용', '동시 사용')),
  container_l REAL NOT NULL CHECK (container_l >= 0.01 AND container_l <= 100),
  seconds REAL NOT NULL CHECK (seconds >= 0.1 AND seconds <= 3600),
  flow_lpm REAL NOT NULL CHECK (flow_lpm >= 0.1 AND flow_lpm <= 100),
  source_type TEXT NOT NULL DEFAULT 'USER' CHECK (source_type IN ('USER')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_measurements_device ON measurements(device_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_measurements_apartment ON measurements(apartment_code);

-- 공개 데이터 스냅샷 발행 이력 (P3 publish용, dataVersion 의 DB 근거)
CREATE TABLE IF NOT EXISTS data_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  published_at TEXT NOT NULL,
  data_version TEXT,
  coverage_json TEXT,
  note TEXT
);
