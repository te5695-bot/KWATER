/* server/src/appDb.js — 운영 DB(db/app.sqlite, WAL) 열기 + 마이그레이션 적용
 *  - 읽기 DB(db/water_living_check.sqlite, readOnly)와 분리된 운영 메타데이터 저장소(관리자 발행 이력 data_versions 만 보관)
 *  - 사용자 데이터(기기 토큰·측정 기록·관심 단지·최근 검색)는 저장하지 않는다(개인정보 미수집)
 *  - db/migrations/*.sql 을 이름순으로 적용하고 schema_migrations 에 기록
 *  - appDbPath 가 null/빈 값이면 사용하지 않음(라우트는 503 DATA_UNAVAILABLE)
 */
const fs = require("node:fs");
const path = require("node:path");

function applyMigrations(db, migrationsDir) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (" +
      "name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
  );
  const done = new Set(db.prepare("SELECT name FROM schema_migrations").all().map((r) => r.name));
  const files = fs.existsSync(migrationsDir)
    ? fs.readdirSync(migrationsDir).filter((f) => /^\d+_.*\.sql$/i.test(f)).sort()
    : [];
  const applied = [];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    db.exec("BEGIN");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)").run(file, new Date().toISOString());
      db.exec("COMMIT");
      applied.push(file);
    } catch (e) {
      try {
        db.exec("ROLLBACK");
      } catch (e2) {
        /* ignore */
      }
      throw new Error("[appDb] 마이그레이션 실패 " + file + ": " + e.message);
    }
  }
  return applied;
}

function openAppDb(appDbPath, migrationsDir) {
  if (!appDbPath) return { db: null, applied: [], error: "disabled" };
  try {
    const { DatabaseSync } = require("node:sqlite");
    fs.mkdirSync(path.dirname(appDbPath), { recursive: true });
    const db = new DatabaseSync(appDbPath);
    db.exec("PRAGMA journal_mode = WAL");
    db.exec("PRAGMA foreign_keys = ON");
    db.exec("PRAGMA busy_timeout = 5000");
    const applied = applyMigrations(db, migrationsDir);
    return { db, applied, error: null };
  } catch (e) {
    console.error("[api] 쓰기 DB(app.sqlite)를 열 수 없습니다:", e.message);
    return { db: null, applied: [], error: e.message };
  }
}

module.exports = { openAppDb, applyMigrations };
