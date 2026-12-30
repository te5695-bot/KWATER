/* scripts/migrate.js — 쓰기 DB(db/app.sqlite) 마이그레이션 적용 CLI
 *  실행: npm run migrate            (기본 db/app.sqlite, env APP_DB_PATH 로 변경 가능)
 *        node scripts/migrate.js <경로>
 *  서버(server/src/main.js)도 시작 시 미적용 마이그레이션을 자동 적용하지만, 배포·점검용으로 따로 실행할 수 있다.
 */
const path = require("node:path");
const { loadConfig } = require("../server/src/config");
const { openAppDb } = require("../server/src/appDb");

const argPath = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
const cfg = loadConfig(argPath ? { appDbPath: argPath } : {});
const { db, applied, error } = openAppDb(cfg.appDbPath, cfg.migrationsDir);

if (!db) {
  console.error("[migrate] 실패:", error || "app DB를 열 수 없습니다.");
  process.exit(1);
}
try {
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name);
  const journal = db.prepare("PRAGMA journal_mode").get().journal_mode;
  console.log(
    JSON.stringify(
      {
        dbPath: cfg.appDbPath,
        journalMode: journal,
        appliedNow: applied,
        appliedAll: db.prepare("SELECT name, applied_at FROM schema_migrations ORDER BY name").all(),
        tables
      },
      null,
      2
    )
  );
} finally {
  db.close();
}
