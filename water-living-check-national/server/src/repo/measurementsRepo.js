/* server/src/repo/measurementsRepo.js — 쓰기 DB(db/app.sqlite) 사용자 측정 기록 저장소
 *  - devices(익명 기기 토큰 해시) · measurements(사용자 직접 측정 기록, source_type='USER')
 *  - 모든 사용자 측정은 MEASURED(실제 측정) 상태이며, 단지 공개 통계와 섞지 않는다.
 *  - appDb 가 없으면 null → 측정/인증 라우트는 503 DATA_UNAVAILABLE
 */
function normalizeRow(r) {
  return {
    id: Number(r.id),
    apartmentCode: r.apartment_code || null,
    tap: r.tap,
    temp: r.temp,
    openState: r.open_state,
    useState: r.use_state,
    containerL: r.container_l,
    seconds: r.seconds,
    flowLpm: r.flow_lpm,
    sourceType: r.source_type,
    status: "MEASURED",
    createdAt: r.created_at
  };
}

function createMeasurementsRepo({ appDb }) {
  if (!appDb) return null;

  function createDevice(tokenHash) {
    const now = new Date().toISOString();
    const res = appDb
      .prepare("INSERT INTO devices (token_hash, created_at, last_seen_at) VALUES (?, ?, ?)")
      .run(tokenHash, now, now);
    return { id: Number(res.lastInsertRowid), createdAt: now };
  }

  function findDevice(tokenHash) {
    const row = appDb
      .prepare("SELECT id, token_hash, created_at, last_seen_at FROM devices WHERE token_hash = ?")
      .get(tokenHash);
    return row ? { id: Number(row.id), createdAt: row.created_at, lastSeenAt: row.last_seen_at } : null;
  }

  function touchDevice(id) {
    appDb.prepare("UPDATE devices SET last_seen_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  }

  function createMeasurement(deviceId, m) {
    const now = new Date().toISOString();
    const res = appDb
      .prepare(
        "INSERT INTO measurements (device_id, apartment_code, tap, temp, open_state, use_state, container_l, seconds, flow_lpm, source_type, created_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'USER', ?)"
      )
      .run(deviceId, m.apartmentCode || null, m.tap, m.temp, m.openState, m.useState, m.containerL, m.seconds, m.flowLpm, now);
    const row = appDb.prepare("SELECT * FROM measurements WHERE id = ?").get(Number(res.lastInsertRowid));
    return normalizeRow(row);
  }

  function listMeasurements(deviceId, { limit, cursor }) {
    const rows = cursor
      ? appDb
          .prepare("SELECT * FROM measurements WHERE device_id = ? AND id < ? ORDER BY id DESC LIMIT ?")
          .all(deviceId, cursor, limit)
      : appDb.prepare("SELECT * FROM measurements WHERE device_id = ? ORDER BY id DESC LIMIT ?").all(deviceId, limit);
    return rows.map(normalizeRow);
  }

  function deleteMeasurement(deviceId, id) {
    const res = appDb.prepare("DELETE FROM measurements WHERE id = ? AND device_id = ?").run(id, deviceId);
    return Number(res.changes) > 0;
  }

  return { createDevice, findDevice, touchDevice, createMeasurement, listMeasurements, deleteMeasurement };
}

module.exports = { createMeasurementsRepo };
