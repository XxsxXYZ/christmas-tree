import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 把 dist/ 发布到 Surge。
 *
 * 用法：
 *   npm run build
 *   npm run deploy:surge                 # 发布到默认域名
 *   npm run deploy:surge -- 你的域名.surge.sh
 *
 * 认证优先级：
 *   1. 环境变量 SURGE_TOKEN
 *   2. 本地 deploy/surge-account.json（已加入 .gitignore，不会提交到 Git）
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DOMAIN = 'merry-photo-tree.surge.sh';
const domain =
  process.argv[2] || process.env.SURGE_DOMAIN || DEFAULT_DOMAIN;
const distDir = path.join(root, 'dist');
const surgeCli = path.join(root, 'node_modules', 'surge', 'bin', 'surge');
const accountPath = path.join(root, 'deploy', 'surge-account.json');

if (!existsSync(path.join(distDir, 'index.html'))) {
  console.error('未找到 dist/index.html。请先运行：npm run build');
  process.exit(1);
}

if (!existsSync(surgeCli)) {
  console.error('未安装 Surge CLI。请先运行：npm install');
  process.exit(1);
}

let token = process.env.SURGE_TOKEN || '';

if (!token && existsSync(accountPath)) {
  try {
    // Windows PowerShell 5 的 UTF-8 输出可能带 BOM，这里一并兼容。
    const raw = readFileSync(accountPath, 'utf8').replace(/^\uFEFF/, '');
    const account = JSON.parse(raw);
    token = account.surge_token || account.token || '';
  } catch (error) {
    console.error('无法读取 deploy/surge-account.json：', error.message);
    process.exit(1);
  }
}

if (!token) {
  console.error(
    [
      '未找到 Surge 凭据。',
      '任选其一：',
      '  1. 先在终端执行 npx surge login（或 npx surge token 后设置 SURGE_TOKEN 环境变量）',
      '  2. 参考 deploy/surge-account.example.json 创建 deploy/surge-account.json',
    ].join('\n'),
  );
  process.exit(1);
}

console.log(`正在把 dist/ 发布到 https://${domain} ...`);

const result = spawnSync(process.execPath, [surgeCli, distDir, domain], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, SURGE_TOKEN: token },
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
