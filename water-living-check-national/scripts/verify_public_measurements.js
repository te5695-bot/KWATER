#!/usr/bin/env node
/* scripts/verify_public_measurements.js — 공개 실측 검증 CLI (공통 기반 B10)
 *
 *  사용법:
 *    node scripts/verify_public_measurements.js [후보.json] [--apply]
 *    기본 후보 파일: data/incoming/public_measurements.json
 *
 *  후보 레코드(JSON 배열 또는 { items: [...] }), 각 항목:
 *    { apartment_id, flow_lpm, measurement_date(YYYY-MM-DD), measurement_location,
 *      measurement_method, source, evidence }
 *    evidence = 원문 근거(공고·검사성적서·현장 기록 URL/문서명) — 없으면 거부(근거 없는 실측 금지)
 *    개인 식별정보 키(name·phone·ho 등)가 있으면 거부.
 *
 *  기본은 미리보기(dry-run)만 한다. `--apply` 를 주면 통과(verified) 항목 중 새 것만
 *  app/data/measurements.json 에 추가한다(중복: apartment_id + measurement_date + flow_lpm + source).
 *  공개 API(/api/v1/apartments/:code/measurements)는 이 파일의 항목을 "검증 완료 공개 실측"으로 노출한다.
 */
const fs = require("node:fs");
const path = require("node:path");
const { verifyPublicMeasurements } = require("./lib/publicMeasurements");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const input = args.find((a) => !a.startsWith("--")) || path.join(ROOT, "data", "incoming", "public_measurements.json");

function fail(msg) {
  console.error("[verify_public_measurements] " + msg);
  process.exit(1);
}

if (!fs.existsSync(input)) {
  fail("후보 파일이 없습니다: " + input + "\n사용법: node scripts/verify_public_measurements.js [후보.json] [--apply]");
}

let raw;
try {
  raw = JSON.parse(fs.readFileSync(input, "utf8"));
} catch (e) {
  fail("후보 파일을 JSON 으로 읽지 못했습니다: " + e.message);
}
const candidates = Array.isArray(raw) ? raw : raw && Array.isArray(raw.items) ? raw.items : null;
if (!candidates) fail("후보 파일은 JSON 배열 또는 { items: [...] } 형식이어야 합니다.");

const apts = JSON.parse(fs.readFileSync(path.join(ROOT, "app", "data", "apartments.json"), "utf8"));
const aptIds = new Set((apts.items || []).map((a) => a.id));
const { verified, rejected } = verifyPublicMeasurements(candidates, { hasApartment: (code) => aptIds.has(code) });

let added = 0;
let skipped = 0;
if (apply && verified.length) {
  const outFile = path.join(ROOT, "app", "data", "measurements.json");
  const doc = JSON.parse(fs.readFileSync(outFile, "utf8"));
  const items = Array.isArray(doc.items) ? doc.items : [];
  const key = (x) => [x.apartment_id, x.measurement_date, x.flow_lpm, x.source].join("|");
  const seen = new Set(items.map(key));
  const now = new Date().toISOString();
  for (const v of verified) {
    const k = key(v);
    if (seen.has(k)) {
      skipped++;
      continue;
    }
    seen.add(k);
    items.push(Object.assign({}, v, { verified_at: now, verified_by: "CLI" }));
    added++;
  }
  if (added) {
    doc.items = items;
    doc.meta = Object.assign({}, doc.meta, { count: items.length, updated: now.slice(0, 10) });
    fs.writeFileSync(outFile, JSON.stringify(doc));
  }
}

console.log(
  JSON.stringify(
    {
      input: path.relative(ROOT, input),
      apply,
      candidates: candidates.length,
      verified: verified.length,
      rejected: rejected.length,
      added,
      skipped,
      rejectedItems: rejected
    },
    null,
    2
  )
);
