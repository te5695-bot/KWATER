// ui.js — 화면 공통 헬퍼 (공통 기반 A5). 디자인·레이아웃은 바꾸지 않고 중복과 표기 규칙만 한 곳에 모은다.
// 새 화면·기능은 여기의 esc/fmt/bdg/link/btn/kv 와 BADGE·MSG 를 그대로 쓴다.

// HTML 이스케이프(사용자 입력·외부 데이터를 innerHTML 에 넣기 전에 항상 통과)
export const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

// 유량 등 숫자 표기(소수 2자리)
export const fmt = n => +n.toFixed(2)

export const link = (path, text, cls = '') => '<a class="' + cls + '" href="#/' + path + '">' + text + '</a>'
export const btn = (id, text, cls = 'soft') => '<button id="' + id + '" class="' + cls + '">' + text + '</button>'

// 자료 상태 배지 6종 (data-badges.css 의 .b-<type> 색과 1:1, 텍스트는 여기서만 정의)
export const BADGE = {
  measured: '실제 측정',
  official: '공식 기록 확인',
  regional: '지역 참고자료',
  inferred: '근거 기반 추론',
  simulation: '가상 체험',
  unknown: '추가 확인 필요'
}
export const bdg = (type, text) => '<span class="badge b-' + type + '">' + (text || BADGE[type] || '') + '</span>'

// 결측·상태 문구 규칙: 값이 없으면 추정하지 않고 '미확인'으로 표시한다
export const MSG = {
  unknown: '미확인',
  loading: '불러오는 중이에요.',
  empty: '아직 표시할 자료가 없어요.',
  error: '자료를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
}

// 표(table) 행: 값이 없으면 미확인
export const kv = (k, v) => '<tr><th>' + k + '</th><td>' + esc(v == null || v === '' ? MSG.unknown : v) + '</td></tr>'
