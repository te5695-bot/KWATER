/* K-water 시설 압력(공공데이터포털 15058037) 표본을 정적 스냅샷으로 저장한다.
 *
 * 서버 API(/api/kwater-pressure)가 없는 정적 호스팅이나 인증키가 설정되지 않은 환경에서도
 * 최근 공개 압력 표본을 보여줄 수 있도록 dist/client/data/api-enrichment.js 의 pressure 배열만 갱신한다.
 * 인증키는 .env 또는 환경변수(KWATER_API_KEY / DATA_GO_KR_API_KEY)에서 읽으며 저장 파일·로그에 남기지 않는다.
 *
 * 사용법:  npm run sync:pressure            (어제 10~11시 창)
 *          node scripts/sync-pressure.cjs 20261230 (특정 날짜 YYYYMMDD)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist/client/data/api-enrichment.js');
const SOURCE = 'https://www.data.go.kr/data/15058037/openapi.do';
const ENDPOINT = 'https://apis.data.go.kr/B500001/rwis/waterPressure_1/list_1';
const MAX_ROWS = 200;

function dotenv() {
  const f = path.join(ROOT, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const clean = (v) => String(v ?? '').trim();
const cleanKey = (v) => { const k = clean(v); if (!k) return ''; try { return /%[0-9A-Fa-f]{2}/.test(k) ? decodeURIComponent(k) : k; } catch { return k; } };
const pick = (row, keys) => keys.map((k) => row[k]).find((v) => v !== null && v !== undefined && clean(v) !== '');

async function api(params, key, timeout = 30000) {
  const u = new URL(ENDPOINT);
  u.searchParams.set('serviceKey', key);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  let res;
  try { res = await fetch(u, { signal: AbortSignal.timeout(timeout), redirect: 'error', headers: { accept: 'application/json' } }); }
  catch { throw Error('네트워크/시간초과'); }
  if (!res.ok) throw Error('HTTP ' + res.status);
  const raw = await res.text();
  let j; try { j = JSON.parse(raw); } catch { throw Error('JSON 응답 아님'); }
  const r = j.response || j;
  const code = r.header?.resultCode;
  if (code != null && !['00', '0', '000', '0000'].includes(String(code))) throw Error('기관 응답 코드 ' + (/^[0-9]+$/.test(String(code)) ? code : '오류'));
  const b = r.body;
  if (!b) throw Error('응답 body 없음');
  const items = b.items?.item ?? b.item ?? b.items;
  const rows = items && typeof items === 'object' ? (Array.isArray(items) ? items : [items]) : [];
  return { rows, total: b.totalCount == null ? null : Number(b.totalCount) };
}

// dist/server/index.js 의 normalize 와 같은 검증 기준(단위·시각·시설·수치 확인)만 저장한다.
function normalize(row) {
  const code = clean(pick(row, ['fcltyMngNo', 'fcltyCd', 'fcltyCode', 'facCode']));
  const facility = clean(pick(row, ['fcltyNm', 'fcltyName', 'facilityName', 'facNm', 'fcltNm']));
  const point = clean(pick(row, ['tagDesc', 'tagNm', 'tagDc', 'expln', 'tagSn', 'tagSN', 'tagsn', 'dataItemDesc', 'dataItemTagsn']));
  const observed = pick(row, ['pressure', 'pressureValue', 'prsr', 'dataVal', 'data', 'val', 'dataValue', 'value']);
  const rawUnit = clean(pick(row, ['unit', 'unitNm', 'dataUnit', 'dataUnitNm', 'itemUnit']));
  const time = clean(pick(row, ['occrDt', 'occrrDt', 'occrrncDt', 'occurDt', 'dataDt', 'obsrvDt', 'survDt', 'obsDt', 'dateTime', 'dataDate', 'date', 'occrDate']));
  const unit = rawUnit.replace(/㎏/g, 'kg').replace(/㎠/g, 'cm²').replace(/cm\^2/gi, 'cm²');
  if (!facility || !code || !time || !/^(-?\d+(?:\.\d+)?)$/.test(clean(observed))) return null;
  if (!/^(?:kgf?\s*\/?\s*(?:cm2|cm²|㎠)|kPa|MPa|bar)$/i.test(unit || 'kg/cm²')) return null;
  const value = Number(observed);
  if (!Number.isFinite(value) || value < 0) return null;
  const div = clean(row.dataItemDiv);
  if (div && div !== 'M') return null;
  const tag = clean(pick(row, ['dataItemTagsn', 'tagSN', 'tagSn', 'tagsn']));
  return { facility: facility.slice(0, 150), code: code.slice(0, 150), tag: tag.slice(0, 150), point: point.slice(0, 150), time: time.slice(0, 150), value, unit: unit || 'kg/cm²', scope: 'facility', source: SOURCE };
}

function load() {
  try {
    const x = fs.readFileSync(OUT, 'utf8').match(/^window\.SUZIP_API_ENRICHMENT=(.*);\s*$/s);
    return JSON.parse(x[1]);
  } catch { return { byId: {}, pressure: [], meta: {} }; }
}
function save(data) {
  fs.writeFileSync(OUT + '.tmp', 'window.SUZIP_API_ENRICHMENT=' + JSON.stringify(data) + ';\n');
  fs.renameSync(OUT + '.tmp', OUT);
}

async function main() {
  dotenv();
  const key = cleanKey(process.env.KWATER_API_KEY || process.env.DATA_GO_KR_API_KEY);
  if (!key) { console.error('.env 파일의 DATA_GO_KR_API_KEY 또는 KWATER_API_KEY 를 설정하세요.'); process.exitCode = 1; return; }
  const arg = process.argv[2];
  const date = arg && /^\d{8}$/.test(arg) ? arg : new Date(Date.now() - 86400000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }).replace(/-/g, '');
  let rows = [], total = null;
  for (let pageNo = 1; pageNo <= 3; pageNo++) {
    try {
      const r = await api({ stDt: date, stTm: '10', edDt: date, edTm: '11', numOfRows: 100, pageNo, _type: 'json' }, key);
      total = r.total;
      rows = rows.concat(r.rows);
      if (!r.rows.length || (total != null && rows.length >= total)) break;
    } catch (e) {
      console.error('page ' + pageNo + ': ' + e.message);
      break;
    }
  }
  const seen = new Set(), valid = [];
  for (const r of rows) {
    const v = normalize(r);
    if (!v) continue;
    const k = v.code + '|' + v.tag + '|' + v.time;
    if (seen.has(k)) continue;
    seen.add(k);
    valid.push(v);
  }
  if (!valid.length) { console.error('검증 가능한 압력 표본이 없습니다(응답 ' + rows.length + '건).'); process.exitCode = 2; return; }
  valid.sort((a, b) => a.code.localeCompare(b.code) || a.tag.localeCompare(b.tag) || a.time.localeCompare(b.time));
  const data = load();
  data.byId ||= {};
  data.meta = { ...(data.meta || {}), pressureSnapshotAt: new Date().toISOString(), pressureWindow: date + ' 10~11시', pressureCount: valid.length, pressureSource: SOURCE };
  data.pressure = valid.slice(0, MAX_ROWS);
  save(data);
  const times = [...new Set(data.pressure.map((x) => x.time))].length;
  console.log('압력 스냅샷 저장: ' + data.pressure.length + '건 (응답 ' + rows.length + '건 · 시각 ' + times + '개) → ' + path.relative(ROOT, OUT));
}
if (require.main === module) main().catch(() => { console.error('수집 중 예외가 발생했습니다. 인증키는 출력하지 않습니다.'); process.exitCode = 1; });
module.exports = { normalize, load, save };