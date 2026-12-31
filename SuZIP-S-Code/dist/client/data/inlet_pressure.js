/* Only verified building/complex inlet measurements may be added here.
 Record schema keyed by exact K-apt building code or public building ID:
 {staticKpa: number|null, dynamicKpa: number|null, measuredAt: 'YYYY-MM-DD',
  point: 'specific complex inlet measurement point', sourceUrl: 'https://...',
  sourceTitle: 'document/agency', scope: 'building-inlet'}.
 Facility sensor observations are NOT building inlet readings. */
window.SUZIP_INLET_PRESSURE={meta:{updated:'2026-12-30',source:'단지 인입부 확인 실측 자료 미확보',count:0},byId:{}};
