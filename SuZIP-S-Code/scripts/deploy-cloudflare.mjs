// 최종본 배포 스크립트(Cloudflare Workers Static Assets).
// 1) .env 의 공개 API 인증키를 Cloudflare Secret으로 업로드(값은 화면에 출력하지 않음)
// 2) 현재 dist/ (수정 없이 그대로) 배포
// 사용: npx wrangler@4 login  (최초 1회)  ->  npm run deploy
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WRANGLER = ['--yes', 'wrangler@4.177.0'];
// 서버 모듈(dist/server/index.js)이 읽는 이름과 동일해야 한다.
const SECRET_KEYS = ['DATA_GO_KR_API_KEY', 'KWATER_API_KEY', 'KAPT_API_KEY', 'BUILDING_API_KEY', 'VWORLD_API_KEY'];

const wrangler = (args, input) => spawnSync('npx', [...WRANGLER, ...args], {
  cwd: ROOT,
  shell: process.platform === 'win32',
  stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'],
  input,
  encoding: 'utf8',
});

function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

if (!existsSync(new URL('../dist/server/index.js', import.meta.url)) || !existsSync(new URL('../dist/client/index.html', import.meta.url))) {
  console.error('dist/server/index.js 또는 dist/client/index.html 이 없습니다.');
  process.exit(1);
}

// 최초 1회 로그인 확인
if (wrangler(['whoami']).status !== 0) {
  console.error('\nCloudflare 로그인이 필요합니다. 터미널에서 먼저 실행하세요:\n  npx wrangler@4 login\n그 다음 다시 npm run deploy');
  process.exit(1);
}

// .env 가 있으면 API 키를 Secret으로 동기화(없으면 기존 Secret 유지)
const envPath = new URL('../.env', import.meta.url);
if (existsSync(envPath)) {
  const env = parseEnv(readFileSync(envPath, 'utf8'));
  const secrets = Object.fromEntries(SECRET_KEYS.filter(k => env[k]).map(k => [k, env[k]]));
  const names = Object.keys(secrets);
  if (names.length) {
    const res = wrangler(['secret', 'bulk'], JSON.stringify(secrets));
    if (res.status !== 0) { console.error('Secret 업로드 실패'); process.exit(1); }
    console.log('Secret 동기화: ' + names.join(', '));
  } else {
    console.log('.env 에 업로드할 API 키가 없어 기존 Secret 을 그대로 사용합니다.');
  }
}

const out = wrangler(['deploy']);
if (out.status !== 0) process.exit(out.status ?? 1);
console.log('\n배포 완료. 위 workers.dev 주소(또는 연결한 도메인)로 접속하세요.');
