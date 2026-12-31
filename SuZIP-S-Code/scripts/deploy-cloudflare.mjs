// 최종본 배포 스크립트(Cloudflare Workers Static Assets) — OAuth 로그인 없이 API 토큰만 사용.
// 1) .env(또는 환경변수)의 CLOUDFLARE_API_TOKEN 으로 인증 (wrangler login/OAuth 사용 안 함)
// 2) .env 의 공개 API 인증키를 Cloudflare Secret으로 업로드(값은 화면에 출력하지 않음)
// 3) 현재 dist/ (수정 없이 그대로) 배포
// 준비: .env 에 CLOUDFLARE_API_TOKEN=... (권한: Account > Workers Scripts: Edit, Account Settings: Read)
// 사용: npm run deploy
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WRANGLER = ['--yes', 'wrangler@4.177.0'];
// 서버 모듈(dist/server/index.js)이 읽는 이름과 동일해야 한다.
const SECRET_KEYS = ['DATA_GO_KR_API_KEY', 'KWATER_API_KEY', 'KAPT_API_KEY', 'BUILDING_API_KEY', 'VWORLD_API_KEY'];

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

const envPath = new URL('../.env', import.meta.url);
const dotenv = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {};
// 실제 환경변수가 있으면 우선, 없으면 .env 값 사용
const cfg = { ...dotenv, ...process.env };
const token = (cfg.CLOUDFLARE_API_TOKEN || '').trim();
if (!token) {
  console.error([
    'CLOUDFLARE_API_TOKEN 이 없습니다. (OAuth 로그인은 사용하지 않습니다)',
    '',
    '1) Cloudflare 대시보드 → 프로필 → API Tokens → Create Token → Custom token',
    '   권한: Account > Workers Scripts: Edit  /  Account > Account Settings: Read',
    '2) SuZIP-S-Code/.env 파일 맨 아래에 추가 (커밋 금지, .gitignore 처리됨):',
    '   CLOUDFLARE_API_TOKEN=발급받은토큰',
    '   (계정이 여러 개면 CLOUDFLARE_ACCOUNT_ID=계정ID 도 함께)',
    '3) 다시 npm run deploy',
  ].join('\n'));
  process.exit(1);
}

const childEnv = { ...process.env, CLOUDFLARE_API_TOKEN: token, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' };
if (cfg.CLOUDFLARE_ACCOUNT_ID) childEnv.CLOUDFLARE_ACCOUNT_ID = String(cfg.CLOUDFLARE_ACCOUNT_ID).trim();

const wrangler = (args, input) => spawnSync('npx', [...WRANGLER, ...args], {
  cwd: ROOT,
  env: childEnv,
  shell: process.platform === 'win32',
  stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'],
  input,
  encoding: 'utf8',
});

// API 키를 Secret으로 동기화(.env 에 없으면 기존 Secret 유지)
const secrets = Object.fromEntries(SECRET_KEYS.filter(k => dotenv[k] && !String(dotenv[k]).startsWith('your')).map(k => [k, dotenv[k]]));
const names = Object.keys(secrets);
if (names.length) {
  const res = wrangler(['secret', 'bulk'], JSON.stringify(secrets));
  if (res.status !== 0) { console.error('Secret 업로드 실패 (토큰 권한/계정 확인: Account > Workers Scripts: Edit)'); process.exit(1); }
  console.log('Secret 동기화: ' + names.join(', '));
} else {
  console.log('.env 에 업로드할 API 키가 없어 기존 Secret 을 그대로 사용합니다.');
}

const out = wrangler(['deploy']);
if (out.status !== 0) process.exit(out.status ?? 1);
console.log('\n배포 완료. 위 workers.dev 주소(또는 연결한 도메인)로 접속하세요.');
