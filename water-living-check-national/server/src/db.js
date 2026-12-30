/* server/src/db.js — 기존 읽기 전용 SQLite(db/water_living_check.sqlite) 열기
 *  - 파일이 없거나 열 수 없으면 null → 라우트는 app/data/*.json(services/*.js) 폴백으로 동작
 *  - 이 DB는 절대 쓰지 않는다(readOnly). 쓰기용 DB(db/app.sqlite)는 P2 이후 별도.
 */
const fs = require("node:fs");

function openReadDb(dbPath) {
  if (!dbPath) return null;
  if (!fs.existsSync(dbPath)) return null;
  try {
    const { DatabaseSync } = require("node:sqlite");
    const db = new DatabaseSync(dbPath, { readOnly: true });
    db.prepare("SELECT 1 AS ok").get();
    return db;
  } catch (e) {
    console.error("[api] SQLite 읽기 DB를 열 수 없어 JSON 폴백을 사용합니다:", e.message);
    return null;
  }
}

module.exports = { openReadDb };
