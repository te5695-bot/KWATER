-- 002_me_collections.sql — 사용자 컬렉션(관심 단지·최근 검색), 익명 기기별 (공통 기반 B7 서버)
--  - 모든 행은 device_id 범위로만 조회·수정·삭제한다(다른 기기 데이터 접근 불가).
--  - 개인 식별정보(이름·호수·전화번호)는 저장하지 않는다. 단지 코드·시각만 보관.

CREATE TABLE IF NOT EXISTS favorites (
  device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  apartment_code TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (device_id, apartment_code)
);

CREATE INDEX IF NOT EXISTS idx_favorites_device ON favorites(device_id, created_at DESC);

CREATE TABLE IF NOT EXISTS recent_searches (
  device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  apartment_code TEXT NOT NULL,
  searched_at TEXT NOT NULL,
  PRIMARY KEY (device_id, apartment_code)
);

CREATE INDEX IF NOT EXISTS idx_recent_device ON recent_searches(device_id, searched_at DESC);
