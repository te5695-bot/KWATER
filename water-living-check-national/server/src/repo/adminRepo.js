/* server/src/repo/adminRepo.js — 관리자 데이터 발행 이력(data_versions) 저장소 (공통 기반 B11/P3 최소 범위)
 *  - data_versions 는 "공개 데이터 스냅샷(dataVersion)을 언제 무엇으로 발행했는지" 기록이다(사용자 데이터·3D와 무관).
 *  - appDb 가 없으면 null → 관리자 라우트는 503 DATA_UNAVAILABLE
 */
function normalizeRow(r) {
  return {
    id: Number(r.id),
    publishedAt: r.published_at,
    dataVersion: r.data_version || null,
    coverage: r.coverage_json ? safeParse(r.coverage_json) : null,
    note: r.note || null
  };
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

function createAdminRepo({ appDb }) {
  if (!appDb) return null;

  function listVersions({ limit = 20 } = {}) {
    const rows = appDb.prepare("SELECT * FROM data_versions ORDER BY id DESC LIMIT ?").all(limit);
    return rows.map(normalizeRow);
  }

  function latestVersion() {
    const row = appDb.prepare("SELECT * FROM data_versions ORDER BY id DESC LIMIT 1").get();
    return row ? normalizeRow(row) : null;
  }

  function publish({ dataVersion, coverage, note }) {
    const publishedAt = new Date().toISOString();
    const coverageJson = coverage ? JSON.stringify(coverage) : null;
    const res = appDb
      .prepare("INSERT INTO data_versions (published_at, data_version, coverage_json, note) VALUES (?, ?, ?, ?)")
      .run(publishedAt, dataVersion || null, coverageJson, note || null);
    const row = appDb.prepare("SELECT * FROM data_versions WHERE id = ?").get(Number(res.lastInsertRowid));
    return normalizeRow(row);
  }

  return { listVersions, latestVersion, publish };
}

module.exports = { createAdminRepo };
