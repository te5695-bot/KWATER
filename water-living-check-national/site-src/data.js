// data.js — 웹서비스 데이터 로더 · 공통 API 계층(공통 기반 A1).
// npm run data(= scripts/refresh_data.js)가 만든 app/data/*.json 을 읽는다.
// 모든 fetch 는 상대경로(문서 기준)이며 해시 라우팅과 충돌하지 않는다.
//
// 규칙(새 기능도 이 규칙을 따른다):
//  - 공개 읽기 데이터(단지·수질·규칙 등) = 정적 JSON(data/*.json)을 그대로 사용한다.
//  - 사용자 데이터(내 측정 기록·관심 단지·최근 검색 등) = /api/v1/me/* (기기 토큰 쿠키)로 저장하고,
//    API 가 없거나 실패하면(GitHub Pages · file:// · 기존 npm start) 호출부가 localStorage 로 폴백한다.
//    → api.available 로 분기, api.request() 가 쿠키·타임아웃·401 재발급을 공통 처리한다.
export const store = {
  idx: [], idxByCode: new Map(),      // 경량 색인: [코드, 이름, 시도, 시군구, 도로명주소]
  full: null, fullByCode: null,       // 상세(단지 페이지에서만 지연 로드)
  wq: null,                           // 정수장 수질(시도 평균)
  wqPlants: null,                     // 정수장별 월별 법정수질검사 상세(수질 확인 페이지에서 지연 로드)
  rules: [],                          // 국내 실증사례 기반 추론 규칙
  coverage: null,
  measurements: [],
  maint: null,
  ready: false, error: null
};

const getJson = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
};

// 같은 리소스를 동시에 여러 번 요청해도 fetch 는 1회만(예: 화면 렌더 중 loadApartment 가 중복 호출돼도 1회).
// 성공 결과는 호출부 store 에 캐시하고, 실패하면 캐시를 비워 다음 호출에서 다시 시도할 수 있게 한다.
const inflight = new Map();
const loadOnce = (key, fn) => {
  if (!inflight.has(key)) {
    inflight.set(key, Promise.resolve().then(fn).catch((e) => { inflight.delete(key); throw e; }));
  }
  return inflight.get(key);
};

export async function initData() {
  const info = { apartments: 0, wq: false, rules: 0, error: null };
  try {
    const j = await getJson('data/apartments_index.json');
    store.idx = (j.rows || []).map(r => ({ id: r[0], name: r[1], sido: r[2], sigg: r[3], road: r[4] }));
    store.idxByCode = new Map(store.idx.map(a => [a.id, a]));
    info.apartments = store.idx.length;
  } catch (e) { store.error = String(e.message || e); info.error = store.error; }
  try { store.wq = await getJson('data/water_quality.json'); info.wq = true; } catch (e) { }
  try { const j = await getJson('data/inference_rules.json'); store.rules = j.rules || []; info.rules = store.rules.length; } catch (e) { }
  try { store.coverage = await getJson('data/coverage.json'); } catch (e) { }
  try { const j = await getJson('data/measurements.json'); store.measurements = j.items || []; } catch (e) { store.measurements = []; }
  try { info.api = await api.detect(); } catch (e) { info.api = false; }
  store.ready = true;
  return info;
}

/* ---------- API v1 (선택): 같은 서버에 /api/v1 이 있으면 사용자 데이터를 서버에 저장한다 ----------
 * - /api/v1/health 가 응답하는 서버(npm run start:api)에서만 available = true
 * - GitHub Pages · file:// · 기존 npm start(app/server.js) 에서는 자동으로 false → localStorage 폴백 유지
 * - 단지·수질·규칙 등 읽기 데이터는 기존 정적 JSON(data/*.json)을 그대로 사용한다
 *   (22,671단지 색인 벌크·정수장 월별 상세는 v1 읽기 API에 아직 없음)
 *
 * 공통 규칙(A1·A3):
 *  - 모든 사용자 API 호출은 api.request() 를 거친다 → credentials:'same-origin'(httpOnly 쿠키 wlc_device),
 *    타임아웃(기본 10초, AbortController), 401 UNAUTHORIZED 시 기기 토큰 재발급 후 1회 재시도,
 *    오류는 status·code·details 가 붙은 Error 로 throw.
 *  - 기기 토큰 발급은 ensureDevice() 로 1회만(동시 호출도 같은 Promise 공유). 같은 기기면 서버가 200 으로 재사용.
 *  - 새 사용자 데이터(/me/favorites 등)도 request('GET', '/me/favorites') 처럼 같은 래퍼를 쓴다.
 */
const API_TIMEOUT_MS = 10000;

function apiError(message, status, code, details) {
  const e = new Error(message);
  e.status = status || 0;
  e.code = code || (status ? 'HTTP_' + status : 'NETWORK_ERROR');
  if (details) e.details = details;
  return e;
}

export const api = {
  base: '/api/v1',
  timeoutMs: API_TIMEOUT_MS,
  available: false,
  _device: null,

  // 저수준 fetch: 응답 본문을 JSON 으로 파싱하고 { status, ok, json } 을 돌려준다. 실패는 throw.
  _raw(method, path, { body, timeout = this.timeoutMs } = {}) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl && timeout > 0 ? setTimeout(() => ctrl.abort(), timeout) : null;
    const headers = { accept: 'application/json' };
    if (body !== undefined) headers['content-type'] = 'application/json';
    return fetch(this.base + path, {
      method, credentials: 'same-origin', headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl ? ctrl.signal : undefined
    }).then(async (r) => {
      const text = await r.text();
      let json = null;
      if (text) { try { json = JSON.parse(text); } catch (e) { json = null; } }
      return { status: r.status, ok: r.ok, json };
    }, (e) => {
      if (e && e.name === 'AbortError') throw apiError('요청 시간이 초과되었습니다(' + timeout + 'ms).', 0, 'TIMEOUT');
      throw apiError((e && e.message) || '네트워크 오류가 발생했습니다.', 0, 'NETWORK_ERROR');
    }).finally(() => { if (timer) clearTimeout(timer); });
  },

  async detect() {
    try {
      if (location.protocol === 'file:') { this.available = false; return false; }
      const r = await this._raw('GET', '/health', { timeout: 4000 });
      this.available = !!(r.ok && r.json && r.json.data && r.json.data.ok);
    } catch (e) { this.available = false; }
    return this.available;
  },

  // 기기 토큰 발급/재사용. 성공하면 true. 실패하면 캐시를 비워 다음 호출에서 다시 시도한다.
  ensureDevice() {
    if (!this.available) return Promise.resolve(false);
    if (!this._device) {
      this._device = this._raw('POST', '/auth/device').then((r) => {
        const ok = r.ok && !!(r.json && r.json.data);
        if (!ok) this._device = null;
        return ok;
      }).catch(() => { this._device = null; return false; });
    }
    return this._device;
  },

  // 공통 요청 래퍼: 성공 시 응답 봉투 { data, meta } 반환, 실패 시 status·code·details 가 붙은 Error throw.
  // auth:false 는 기기 토큰이 필요 없는 호출(health·auth/device)용.
  async request(method, path, { body, timeout = this.timeoutMs, auth = true } = {}) {
    let dev = null;
    if (auth) { dev = this.ensureDevice(); await dev; }
    let r = await this._raw(method, path, { body, timeout });
    if (r.status === 401 && auth) {
      // 이 기기 토큰으로 처음 받은 401 이면 캐시를 비운다 → 동시에 401 을 받은 요청들도 재발급은 1회만
      if (this._device === dev) this._device = null;
      await this.ensureDevice();
      r = await this._raw(method, path, { body, timeout }); // 1회만 재시도
    }
    if (!r.ok) {
      const e = (r.json && r.json.error) || {};
      throw apiError(e.message || (method + ' ' + path + ' → HTTP ' + r.status), r.status, e.code || 'HTTP_' + r.status, e.details);
    }
    return r.json || { data: null, meta: null };
  },

  async listMeasurements({ limit = 100 } = {}) {
    if (!this.available) return [];
    const env = await this.request('GET', '/me/measurements?limit=' + encodeURIComponent(limit));
    return (env.data && env.data.items) || [];
  },

  async createMeasurement(body) {
    if (!this.available) throw apiError('API를 사용할 수 없습니다.', 0, 'API_UNAVAILABLE');
    const env = await this.request('POST', '/measurements', { body });
    return env.data.measurement;
  },

  async deleteMeasurement(id) {
    if (!this.available) throw apiError('API를 사용할 수 없습니다.', 0, 'API_UNAVAILABLE');
    try { await this.request('DELETE', '/me/measurements/' + encodeURIComponent(id)); }
    catch (e) { if (e.status === 404) return true; throw e; }
    return true;
  },

  /* ---------- B7 사용자 컬렉션(관심 단지·최근 검색) ----------
   * 화면은 로컬(state.fav·state.recent)을 먼저 쓰고 이 메서드로 서버와 병행 동기화한다(best-effort).
   * 서버는 데이터에 있는 아파트 코드만 허용(없는 단지 404) → 호출부가 aptOf() 로 걸러 보낸다.
   * 응답 항목: 관심 단지 { apartmentCode, createdAt } · 최근 검색 { apartmentCode, searchedAt } */
  async listFavorites({ limit = 200 } = {}) {
    if (!this.available) return [];
    const env = await this.request('GET', '/me/favorites?limit=' + encodeURIComponent(limit));
    return (env.data && env.data.items) || [];
  },

  async addFavorite(code) {
    if (!this.available) throw apiError('API를 사용할 수 없습니다.', 0, 'API_UNAVAILABLE');
    const env = await this.request('PUT', '/me/favorites/' + encodeURIComponent(code));
    return env.data.favorite;
  },

  async removeFavorite(code) {
    if (!this.available) throw apiError('API를 사용할 수 없습니다.', 0, 'API_UNAVAILABLE');
    try { await this.request('DELETE', '/me/favorites/' + encodeURIComponent(code)); }
    catch (e) { if (e.status === 404) return true; throw e; } // 이미 없으면 성공으로 본다
    return true;
  },

  async listRecentSearches({ limit = 30 } = {}) {
    if (!this.available) return [];
    const env = await this.request('GET', '/me/recent-searches?limit=' + encodeURIComponent(limit));
    return (env.data && env.data.items) || [];
  },

  async addRecentSearch(code) {
    if (!this.available) throw apiError('API를 사용할 수 없습니다.', 0, 'API_UNAVAILABLE');
    const env = await this.request('PUT', '/me/recent-searches/' + encodeURIComponent(code));
    return env.data.item;
  },

  async removeRecentSearch(code) {
    if (!this.available) throw apiError('API를 사용할 수 없습니다.', 0, 'API_UNAVAILABLE');
    try { await this.request('DELETE', '/me/recent-searches/' + encodeURIComponent(code)); }
    catch (e) { if (e.status === 404) return true; throw e; }
    return true;
  },

  async clearRecentSearches() {
    if (!this.available) throw apiError('API를 사용할 수 없습니다.', 0, 'API_UNAVAILABLE');
    const env = await this.request('DELETE', '/me/recent-searches');
    return (env.data && env.data.cleared) || 0;
  }
};

export async function loadApartment(code) {
  if (!store.full) {
    await loadOnce('apartments.json', async () => {
      if (store.full) return;
      const j = await getJson('data/apartments.json');
      store.full = j.items || [];
      store.fullByCode = new Map(store.full.map(a => [a.id, a]));
    });
  }
  return store.fullByCode ? store.fullByCode.get(code) || null : null;
}

export async function loadMaintenance() {
  if (store.maint) return store.maint;
  return loadOnce('maintenance.json', async () => {
    if (store.maint) return store.maint;
    store.maint = await getJson('data/maintenance.json');
    return store.maint;
  });
}

// 정수장별 월별 법정수질검사 상세 — scripts/build_water_quality_details.js 가 만든 JSON.
// (npm run data 는 water_quality.json 만 다시 쓰므로 이 파일은 유지된다.)
export async function loadQualityPlants() {
  if (store.wqPlants) return store.wqPlants;
  return loadOnce('water_quality_plants.json', async () => {
    if (store.wqPlants) return store.wqPlants;
    store.wqPlants = await getJson('data/water_quality_plants.json');
    return store.wqPlants;
  });
}

export function sidoAvg(sido) {
  const w = store.wq && store.wq.bySido ? store.wq.bySido[sido] : null;
  if (!w || !w.avg) return null;
  // {plants, checks, ph, tb, cl, fe, gb} 평탄화
  return Object.assign({ plants: w.plants, checks: w.checks }, w.avg);
}
