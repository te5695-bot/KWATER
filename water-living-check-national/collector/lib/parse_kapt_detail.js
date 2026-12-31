/*
 * K-apt "우리단지 기본정보" HTML 파서
 * - /cmmn/selectKapt.do 응답 HTML에서 기본정보 표와 주소 스크립트를 추출합니다.
 */
function strip(h) {
  return h
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, " ").trim();
}
// 시공사/시행사 문자열에 섞여 들어온 전화번호(예: "모아건설062-520-1060")는 제거한다.
function stripPhone(s) {
  if (typeof s !== "string") return s;
  const out = s.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, "").replace(/0\d{9,10}/g, "");
  if (out === s) return s;
  return out.replace(/\s{2,}/g, " ").trim();
}
function parseKaptDetail(html, kaptCode) {
  // 1) 주소: arrGbn.push("B"); arrAddr.push("...")
  const addrs = { B: [], R: [] };
  const reA = /arrGbn\.push\("([^"]*)"\);\s*arrAddr\.push\("([^"]*)"\);/g;
  let m;
  while ((m = reA.exec(html))) {
    if (m[2] && m[2] !== "undefined") (addrs[m[1]] || (addrs[m[1]] = [])).push(m[2]);
  }
  // 2) 기본정보 표
  const tIdx = html.indexOf('caption>기본정보');
  let table = "";
  if (tIdx >= 0) {
    const start = html.lastIndexOf("<table", tIdx);
    const end = html.indexOf("</table>", tIdx);
    table = html.slice(start, end + 8);
  }
  // 툴팁(helpB) 및 스크립트 제거
  table = table.replace(/<div class="helpB">[\s\S]*?<\/div>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ");
  const out = { kaptCode: kaptCode || "" };
  const reRow = /<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g;
  let r;
  while ((r = reRow.exec(table))) {
    const k = strip(r[1]);
    const v = strip(r[2]);
    if (/^명칭/.test(k)) {
      const mm = v.match(/^([\s\S]*?)\s*\(([A-Za-z0-9]+)\)\s*$/);
      if (mm) { out.kaptName = mm[1].trim(); out.kaptCode = mm[2]; } else out.kaptName = v;
    }
    else if (k === "단지분류") out.category = v;
    else if (k === "분양형태") out.saleType = v;
    else if (k === "관리방식") out.mgmtType = v;
    else if (k === "난방방식") out.heatType = v;
    else if (k === "복도유형") out.corridorType = v;
    else if (k === "연면적") out.totalArea = v;
    else if (k === "사용승인일") out.useDate = v;
    else if (/^동수\s*\/\s*세대수/.test(k)) {
      const mm = v.match(/^(\d+)\s*\/\s*([\d,]+)\s*세대/);
      if (mm) { out.dongCount = +mm[1]; out.householdCount = +mm[2].replace(/,/g, ""); }
      else out.dongHouseholdRaw = v;
    }
    else if (k === "주거전용면적") out.exclusiveArea = v;
    else if (/^관리사무소연락처/.test(k)) {
      // 공개데이터의 관리사무소 전화·FAX 번호는 수집·저장하지 않는다(개인정보 최소화).
    }
    else if (k === "K-apt 가입일") out.kaptJoinDate = v;
    else if (/^면적별 세대현황/.test(k)) out.areaDist = v;
    else if (/^시공사/.test(k)) out.builderRaw = v;
    else if (/^홈페이지/.test(k)) out.homepage = v;
    else if (/^지역난방|^주택관리업자|^일반관리/.test(k)) out[k] = v;
  }
  // 면적별 세대현황은 td 안의 li 구조라 별도 파싱 (스크립트 제거 전 원본 표에서)
  const rawTable = (function () {
    if (tIdx < 0) return "";
    const start = html.lastIndexOf("<table", tIdx);
    const end = html.indexOf("</table>", tIdx);
    return html.slice(start, end + 8).replace(/<script[\s\S]*?<\/script>/g, " ");
  })();
  const ad = rawTable.match(/id="area_cnt"[\s\S]*?<\/td>/);
  if (ad) {
    const items = [...ad[0].matchAll(/<li>\s*<b>([\s\S]*?)<\/b>\s*<span>([\s\S]*?)<\/span>\s*<\/li>/g)].map((x) => ({ range: strip(x[1]).replace(/\s*:\s*$/, ""), count: strip(x[2]) }));
    if (items.length) out.areaDistJson = items;
  }
  const hpHtml = table.match(/<a[^>]*href="(http[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  if (hpHtml && !out.homepage) out.homepage = hpHtml[1];
  out.addrJibun = (addrs.B || []).join(" / ");
  out.addrRoad = (addrs.R || []).join(" / ");
  // 시공사/시행사 분리
  if (out.builderRaw) {
    const parts = out.builderRaw.split("/").map((s) => s.trim());
    out.builder = stripPhone(parts[0] || ""); out.developer = stripPhone(parts.slice(1).join(" / "));
    delete out.builderRaw;
  }
  delete out.dongHouseholdRaw; delete out.phoneRaw; delete out.phone; delete out.fax;
  return out;
}
module.exports = { parseKaptDetail, strip };
