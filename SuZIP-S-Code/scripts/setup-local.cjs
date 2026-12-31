/* SuZIP-S-Code 를 이 저장소(clone)에서 바로 실행할 수 있게 큰 공개데이터 파일을 채운다.
 *
 * SuZIP-S-Code 폴더는 팀 저장소의 파일당 5MB 제한 때문에 5MB를 넘는 공개데이터 12개가 빠져 있다.
 * 같은 저장소의 water-living-check-national/app/data/ 에 같은 경로로 들어 있으므로, 없을 때만 복사한다.
 * (npm start 전에 prestart 로 자동 실행된다. 인증키와 무관하며 네트워크를 쓰지 않는다.)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.resolve(ROOT, '..', 'water-living-check-national', 'app', 'data');
const DST = path.join(ROOT, 'dist', 'client', 'data');
const FILES = [
  'apartments.js', 'apartments.json', 'history.js', 'maintenance.json',
  'properties/priority-villa.json',
  'properties/villa-0.json', 'properties/villa-1.json', 'properties/villa-2.json', 'properties/villa-3.json', 'properties/villa-4.json', 'properties/villa-5.json', 'properties/villa-6.json',
];
let present = 0, copied = 0; const missing = [];
for (const rel of FILES) {
  const dst = path.join(DST, rel), src = path.join(SRC, rel);
  if (fs.existsSync(dst)) { present++; continue; }
  if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); copied++; }
  else missing.push(rel);
}
console.log('큰 공개데이터 확인: 있음 ' + present + ' · 복사 ' + copied + ' · 없음 ' + missing.length + (missing.length ? ' (' + missing.join(', ') + ')' : ''));
if (missing.length) console.log('안내: 같은 저장소의 water-living-check-national/app/data/ 에서 해당 파일을 dist/client/data/ 로 복사하세요. 인증키는 필요 없습니다.');