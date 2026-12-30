/* server/src/repo/meCollectionsRepo.js — 사용자 컬렉션 저장소 (공통 기반 B7 앞단)
 *  - favorites(관심 단지) · recent_searches(최근 검색)
 *  - 모든 쿼리는 device_id 로 범위 제한(다른 기기 데이터 접근 불가)
 *  - appDb 가 없으면 null → 라우트는 meRoute 의 requireDevice 가 503 DATA_UNAVAILABLE 로 처리
 */
const MAX_RECENT = 30; // 기기당 최근 검색 보관 수(초과분은 오래된 것부터 삭제)

function createMeCollectionsRepo({ appDb }) {
  if (!appDb) return null;
  const now = () => new Date().toISOString();

  /* ---------- 관심 단지 ---------- */
  function listFavorites(deviceId, { limit = 100 } = {}) {
    const rows = appDb
      .prepare("SELECT apartment_code, created_at FROM favorites WHERE device_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?")
      .all(deviceId, limit);
    return rows.map((r) => ({ apartmentCode: r.apartment_code, createdAt: r.created_at }));
  }

  function addFavorite(deviceId, apartmentCode) {
    const createdAt = now();
    const res = appDb
      .prepare("INSERT OR IGNORE INTO favorites (device_id, apartment_code, created_at) VALUES (?, ?, ?)")
      .run(deviceId, apartmentCode, createdAt);
    const row = appDb
      .prepare("SELECT apartment_code, created_at FROM favorites WHERE device_id = ? AND apartment_code = ?")
      .get(deviceId, apartmentCode);
    return { created: Number(res.changes) > 0, item: { apartmentCode: row.apartment_code, createdAt: row.created_at } };
  }

  function removeFavorite(deviceId, apartmentCode) {
    const res = appDb.prepare("DELETE FROM favorites WHERE device_id = ? AND apartment_code = ?").run(deviceId, apartmentCode);
    return Number(res.changes) > 0;
  }

  /* ---------- 최근 검색 ---------- */
  function listRecent(deviceId, { limit = 20 } = {}) {
    const rows = appDb
      .prepare("SELECT apartment_code, searched_at FROM recent_searches WHERE device_id = ? ORDER BY searched_at DESC, rowid DESC LIMIT ?")
      .all(deviceId, limit);
    return rows.map((r) => ({ apartmentCode: r.apartment_code, searchedAt: r.searched_at }));
  }

  // 이미 있으면 맨 앞으로(시각 갱신), 오래된 항목은 MAX_RECENT 개만 남긴다
  function addRecent(deviceId, apartmentCode) {
    const searchedAt = now();
    appDb
      .prepare(
        "INSERT INTO recent_searches (device_id, apartment_code, searched_at) VALUES (?, ?, ?) " +
          "ON CONFLICT(device_id, apartment_code) DO UPDATE SET searched_at = excluded.searched_at"
      )
      .run(deviceId, apartmentCode, searchedAt);
    appDb
      .prepare(
        "DELETE FROM recent_searches WHERE device_id = ? AND rowid NOT IN " +
          "(SELECT rowid FROM recent_searches WHERE device_id = ? ORDER BY searched_at DESC, rowid DESC LIMIT ?)"
      )
      .run(deviceId, deviceId, MAX_RECENT);
    return { apartmentCode, searchedAt };
  }

  function removeRecent(deviceId, apartmentCode) {
    const res = appDb.prepare("DELETE FROM recent_searches WHERE device_id = ? AND apartment_code = ?").run(deviceId, apartmentCode);
    return Number(res.changes) > 0;
  }

  function clearRecent(deviceId) {
    const res = appDb.prepare("DELETE FROM recent_searches WHERE device_id = ?").run(deviceId);
    return Number(res.changes);
  }

  return { listFavorites, addFavorite, removeFavorite, listRecent, addRecent, removeRecent, clearRecent, MAX_RECENT };
}

module.exports = { createMeCollectionsRepo, MAX_RECENT };
