/* scripts/lib/publicMeasurements.js — 공개 실측(검증 완료) 레코드 검증 로직 (B10)
 *  - scripts/verify_public_measurements.js 와 test/api.b.test.js 에서 사용하는 순수 함수
 *  - "근거 없는 실측 금지" 원칙: 출처·측정일·측정위치·방법·원문 근거(evidence) 가 없으면 공개하지 않는다.
 *  - 개인 식별정보로 보이는 키(이름·전화·호수 등)가 있으면 거부한다.
 */
const CODE = /^[A-Za-z0-9_-]{1,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PII_KEY = /^(name|username|phone|tel|contact|mobile|ho|household|resident|email|ssn)$/i;

function isNonEmpty(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function verifyPublicMeasurements(records, { hasApartment } = {}) {
  const verified = [];
  const rejected = [];
  const list = Array.isArray(records) ? records : [];

  list.forEach((r, index) => {
    if (!r || typeof r !== "object" || Array.isArray(r)) {
      rejected.push({ index, reasons: ["객체가 아닙니다."] });
      return;
    }
    const reasons = [];
    const code = typeof r.apartment_id === "string" ? r.apartment_id.trim() : "";
    if (!CODE.test(code)) reasons.push("apartment_id 형식이 올바르지 않습니다.");
    else if (typeof hasApartment === "function" && !hasApartment(code)) reasons.push("단지 코드가 데이터에 없습니다: " + code);

    const flow = Number(r.flow_lpm);
    if (!Number.isFinite(flow) || flow < 0.1 || flow > 100) reasons.push("flow_lpm 은 0.1~100 L/min 숫자여야 합니다.");

    const date = typeof r.measurement_date === "string" ? r.measurement_date.trim() : "";
    if (!DATE.test(date) || Number.isNaN(Date.parse(date))) reasons.push("measurement_date 는 YYYY-MM-DD 여야 합니다.");

    for (const key of ["measurement_location", "measurement_method", "source", "evidence"]) {
      if (!isNonEmpty(r[key])) reasons.push(key + " 가 비어 있습니다(근거 필수).");
    }

    const pii = Object.keys(r).filter((k) => PII_KEY.test(k));
    if (pii.length) reasons.push("개인 식별정보로 보이는 필드가 있습니다: " + pii.join(", "));

    if (reasons.length) {
      rejected.push({ index, apartment_id: code || null, reasons });
      return;
    }

    verified.push({
      apartment_id: code,
      flow_lpm: Math.round(flow * 100) / 100,
      measurement_date: date,
      measurement_location: r.measurement_location.trim(),
      measurement_method: r.measurement_method.trim(),
      source: r.source.trim(),
      evidence: r.evidence.trim(),
      status: "MEASURED",
      verified: true
    });
  });

  return { verified, rejected };
}

module.exports = { verifyPublicMeasurements };
