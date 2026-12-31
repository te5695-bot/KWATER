// data.js — 웹서비스 데이터 로더.
// npm run data(= scripts/refresh_data.js)가 만든 app/data/*.json 을 읽는다.
// 모든 fetch 는 상대경로(문서 기준)이며 해시 라우팅과 충돌하지 않는다.
export const store = {
  idx: [], idxByCode: new Map(),      // 경량 색인: [코드, 이름, 시도, 시군구, 도로명주소]
  full: null, fullByCode: null,       // 상세(단지 페이지에서만 지연 로드)
  wq: null,                           // 정수장 수질(시도 평균)
  wqPlants: null, wqPlantsLoading: null, // 정수장별 월별 법정수질검사 상세(수질 확인 페이지에서 지연 로드)
  rules: [],                          // 국내 실증사례 기반 추론 규칙
  coverage: null,
  measurements: [],
  maint: null, maintLoading: null,
  ready: false, error: null
};

const getJson = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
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
  store.ready = true;
  return info;
}

let fullLoading;
export async function loadApartment(code) {
  if (!store.full) {
    if(!fullLoading) fullLoading=getJson('data/apartments.json').then(j=>{
      store.full=j.items||[];
      store.fullByCode=new Map(store.full.map(a=>[a.id,a]));
    }).catch(e=>{fullLoading=null;throw e});
    await fullLoading;
  }
  return store.fullByCode.get(code) || null;
}

export async function loadMaintenance() {
  if (store.maint) return store.maint;
  if (!store.maintLoading) store.maintLoading = getJson('data/maintenance.json').then(j => (store.maint = j)).catch(e => { store.maintLoading = null; throw e; });
  return store.maintLoading;
}

// 정수장별 월별 법정수질검사 상세 — scripts/build_water_quality_details.js 가 만든 JSON.
// (npm run data 는 water_quality.json 만 다시 쓰므로 이 파일은 유지된다.)
export async function loadQualityPlants() {
  if (store.wqPlants) return store.wqPlants;
  if (!store.wqPlantsLoading) {
    store.wqPlantsLoading = getJson('data/water_quality_plants.json')
      .then(j => (store.wqPlants = j))
      .catch(e => { store.wqPlantsLoading = null; throw e; });
  }
  return store.wqPlantsLoading;
}

export function sidoAvg(sido) {
  const w = store.wq && store.wq.bySido ? store.wq.bySido[sido] : null;
  if (!w || !w.avg) return null;
  // {plants, checks, ph, tb, cl, fe, gb} 평탄화
  return Object.assign({ plants: w.plants, checks: w.checks }, w.avg);
}
