// state.js — localStorage['wlc3'] 상태 스키마·버전·마이그레이션 (공통 기반 A2)
// - 새 기능이 상태 필드를 추가해도 기존 사용자의 저장 데이터가 깨지지 않게 한다.
// - state.v = STATE_VERSION. 스키마를 바꾸면 STATE_VERSION 을 올리고 migrateState() 에 단계를 추가한다.
// - 구분 규칙: 사용자 데이터(관심 단지·최근 검색·측정 기록)는 전부 로컬(state.fav/recent/logs)에 저장하고,
//   서버와 동기화되는 기록은 `id`(서버 id)·`server:true` 표시로 구분한다(측정 기록에 적용된 패턴).
//   예: state.logs 의 항목은 id 가 있으면 서버 동기화본, 없으면 로컬 전용본 → isSynced().
// - 모르는 필드(예: 분석 체크리스트 state[단지코드+항목id])는 마이그레이션에서 버리지 않고 그대로 보존한다.

export const STATE_VERSION = 2;
export const STATE_KEY = 'wlc3';

// 현재 스키마의 기본값. 새 필드는 여기에 추가한다.
export function stateDefaults() {
  return {
    cap: 2,                       // 3D 체험 물통 용량(L)
    rate: 1,                      // 3D 재생 속도
    slots: [{}, {}],              // 비교 슬롯(우리 집 / 이웃)
    recent: [],                   // 최근 본 단지 코드
    fav: [],                      // 관심 단지 코드
    logs: [],                     // 내 측정 기록(로컬 전용 | 서버 동기화본: id·server)
    place: '',                    // 현재 선택 단지 코드
    flow: 8,                      // 3D 체험 유량(L/min, 가상 시뮬레이션)
    qBuilding: null,              // 수질 확인 화면에서 선택한 건물 유형(아파트 외) { name, sido, sigg, kind, id }
    qc: { plant: '', mode: 'latest', metric: 'tb', item: '' } // 수질 확인 화면 선택 상태
  };
}

// 서버와 동기화된 기록인지(측정 기록: id 가 있으면 서버 동기화본)
export const isSynced = (record) => !!(record && record.id);

/* ---------- B7 서버 동기화 병합 (관심 단지·최근 검색) ----------
 * 화면은 항상 로컬(state.fav·state.recent)을 먼저 쓰고, API 가 있으면 서버 목록과 합집합으로 합친다.
 * - 로컬(최신순) 항목을 앞에 두고, 서버에만 있는 항목을 뒤에 붙인다. 중복·비문자열은 버린다.
 * - limit > 0 이면 앞에서부터 limit 개만 남긴다(최근 검색 화면과 같은 15개 등). */
export function mergeCodes(local, server, limit = 0) {
  const out = [];
  const seen = new Set();
  for (const list of [local, server]) {
    if (!Array.isArray(list)) continue;
    for (const c of list) {
      if (typeof c !== 'string' || !c || seen.has(c)) continue;
      seen.add(c); out.push(c);
    }
  }
  return limit > 0 ? out.slice(0, limit) : out;
}
export const mergeFavorites = (local, server) => mergeCodes(local, server);
export const mergeRecent = (local, server, limit = 15) => mergeCodes(local, server, limit);

/* ---------- B8 측정 표본 정규화 ----------
 * 서버 계약(POST /api/v1/measurements 의 samples): 0.1~100 L/min 숫자, 최대 3개(최근 3회).
 * 화면의 측정 표본(vals)을 그대로 보내면 범위 밖 값·NaN 때문에 요청 전체가 400 이 되므로 여기서 걸러낸다. */
export function measureSamples(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map(Number)
    .filter((x) => Number.isFinite(x) && x >= 0.1 && x <= 100)
    .slice(-3)
    .map((x) => Math.round(x * 100) / 100);
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const strArray = (v, fallback) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : fallback);
const num = (v, fallback, min) => {
  const n = Number(v);
  return Number.isFinite(n) && n > min ? n : fallback;
};

// 저장된 값(구버전·손상 포함) → 현재 스키마로 보정. 입력 객체는 수정하지 않는다.
export function migrateState(raw) {
  const base = stateDefaults();
  const src = isObj(raw) ? raw : {};
  // 알 수 없는 필드(동적 체크 상태 등)는 그대로 두고, 기본값 위에 저장값을 덮어쓴다.
  const s = Object.assign({}, base, src);
  s.v = STATE_VERSION;

  s.cap = num(s.cap, base.cap, 0);
  s.rate = num(s.rate, base.rate, 0);
  s.flow = num(s.flow, base.flow, 0);
  s.place = typeof s.place === 'string' ? s.place : base.place;
  s.recent = strArray(s.recent, base.recent);
  s.fav = strArray(s.fav, base.fav);
  s.logs = Array.isArray(s.logs) ? s.logs.filter((l) => isObj(l)) : base.logs;
  s.slots = Array.isArray(s.slots)
    ? base.slots.map((d, i) => Object.assign({}, d, isObj(s.slots[i]) ? s.slots[i] : {}))
    : base.slots;
  s.qBuilding = isObj(s.qBuilding) ? s.qBuilding : null;
  s.qc = Object.assign({}, base.qc, isObj(s.qc) ? s.qc : {});

  return s;
}

// 저장소에서 읽어 마이그레이션한다.
// - 구버전/손상 데이터면 원본을 `wlc3.bak` 에 한 번만 백업한 뒤 새 스키마로 저장한다(되돌리기용).
// - 저장소를 읽을 수 없거나(사생활 보호 모드 등) 값이 없으면 기본값을 돌려준다.
export function loadState(storage, key = STATE_KEY) {
  let text = null;
  try { text = storage ? storage.getItem(key) : null; } catch (e) { text = null; }
  let raw = null;
  try { raw = text ? JSON.parse(text) : null; } catch (e) { raw = null; }

  const state = migrateState(raw);
  const needsUpgrade = !!text && (!isObj(raw) || raw.v !== STATE_VERSION);
  if (needsUpgrade) {
    try {
      if (!storage.getItem(key + '.bak')) storage.setItem(key + '.bak', text);
      storage.setItem(key, JSON.stringify(state));
    } catch (e) { /* 저장 실패해도 화면은 기본값으로 동작 */ }
  }
  return state;
}
