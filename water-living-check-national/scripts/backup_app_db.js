#!/usr/bin/env node
/* scripts/backup_app_db.js — SQLite 백업 (공통 기반 B12 / P4 최소)
 *
 *  사용법:
 *    node scripts/backup_app_db.js                 → 쓰기 DB(db/app.sqlite) 백업
 *    node scripts/backup_app_db.js --read          → 읽기 DB(db/water_living_check.sqlite) 도 함께
 *    node scripts/backup_app_db.js --dir <폴더>     → 백업 위치 변경(기본 db/backups, git 미추적)
 *
 *  - VACUUM INTO 로 WAL 내용까지 포함한 일관 스냅샷을 만든다(서버 실행 중에도 안전).
 *  - 백업 후 PRAGMA integrity_check 결과가 ok 인지 확인한다.
 *  - 환경변수: APP_DB_PATH(쓰기 DB) · DB_PATH(읽기 DB)
 */
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const withRead = args.includes("--read");
const dirArg = args.indexOf("--dir");
const backupDir = path.resolve(dirArg >= 0 && args[dirArg + 1] ? args[dirArg + 1] : path.join(ROOT, "db", "backups"));

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

function backupOne(label, srcPath) {
  if (!srcPath || !fs.existsSync(srcPath)) {
    return { label, src: srcPath || null, skipped: "원본 DB 없음" };
  }
  fs.mkdirSync(backupDir, { recursive: true });
  let out = path.join(backupDir, label + "-" + stamp() + ".sqlite");
  for (let i = 1; fs.existsSync(out); i++) out = path.join(backupDir, label + "-" + stamp() + "-" + i + ".sqlite");

  const src = new DatabaseSync(srcPath);
  try {
    src.exec("PRAGMA busy_timeout = 5000");
    src.exec("VACUUM INTO '" + out.replace(/'/g, "''") + "'");
  } finally {
    src.close();
  }
  const copy = new DatabaseSync(out, { readOnly: true });
  let integrity = "unknown";
  try {
    const r = copy.prepare("PRAGMA integrity_check").get();
    integrity = r ? Object.values(r)[0] : "unknown";
  } finally {
    copy.close();
  }
  const size = fs.statSync(out).size;
  if (integrity !== "ok") throw new Error("백업 무결성 검사 실패(" + label + "): " + integrity);
  return { label, src: srcPath, out, size, integrity };
}

const results = [];
results.push(backupOne("app", path.resolve(process.env.APP_DB_PATH || path.join(ROOT, "db", "app.sqlite"))));
if (withRead) results.push(backupOne("read", path.resolve(process.env.DB_PATH || path.join(ROOT, "db", "water_living_check.sqlite"))));

console.log(JSON.stringify({ backupDir, results }, null, 2));
