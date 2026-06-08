/**
 * 前后端依赖一致性检查
 * 用法: npx tsx scripts/check-deps.ts
 * 检查前后端是否有重复/版本不一致的依赖，以及是否有已知风险包
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '../../..');

interface PkgJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

const KNOWN_RISK_PACKAGES: Record<string, string> = {
  lodash: '考虑使用 lodash-es 或原生替代',
  moment: 'moment 已进入维护期，建议使用 dayjs',
  'core-js': '检查是否真正需要 core-js polyfill',
};

const cols = {
  ok: (s: string) => `\x1b[32m${s}\x1b[0m`,
  warn: (s: string) => `\x1b[33m${s}\x1b[0m`,
  err: (s: string) => `\x1b[31m${s}\x1b[0m`,
  dim: (s: string) => `\x1b[90m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
};

function loadPkg(dir: string): PkgJson | null {
  const p = resolve(root, dir, 'package.json');
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, 'utf-8'));
}

function allDeps(pkg: PkgJson): Record<string, string> {
  return { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
}

const frontend = loadPkg('font-end');
const backend = loadPkg('service-side');

if (!frontend) console.log(cols.err('❌ 未找到 font-end/package.json'));
if (!backend) console.log(cols.err('❌ 未找到 service-side/package.json'));

if (!frontend || !backend) process.exit(1);

const fd = allDeps(frontend);
const bd = allDeps(backend);

// 1. 重复依赖版本检查
const shared = Object.keys(fd).filter((k) => k in bd);
console.log(cols.bold(`\n共享依赖 (${shared.length} 个):`));

let mismatch = 0;
for (const pkg of shared) {
  const fv = fd[pkg] ?? '';
  const bv = bd[pkg] ?? '';
  if (fv === bv) {
    console.log(`  ${cols.ok('✓')} ${pkg}: ${cols.dim(fv)}`);
  } else {
    mismatch++;
    console.log(`  ${cols.warn('⚠')} ${pkg}: 前端 ${fv} ≠ 后端 ${bv}`);
  }
}

// 2. 仅前端依赖
const feOnly = Object.keys(fd).filter((k) => !(k in bd));
console.log(cols.bold(`\n仅前端依赖 (${feOnly.length} 个):`));
for (const pkg of feOnly) {
  console.log(`  ${cols.dim('○')} ${pkg}: ${fd[pkg]}`);
}

// 3. 仅后端依赖
const beOnly = Object.keys(bd).filter((k) => !(k in fd));
console.log(cols.bold(`\n仅后端依赖 (${beOnly.length} 个):`));
for (const pkg of beOnly) {
  console.log(`  ${cols.dim('○')} ${pkg}: ${bd[pkg]}`);
}

// 4. 已知风险包
console.log(cols.bold(`\n已知风险检查:`));
let riskCount = 0;
for (const [name, reason] of Object.entries(KNOWN_RISK_PACKAGES)) {
  if (name in fd || name in bd) {
    riskCount++;
    console.log(`  ${cols.warn('⚠')} ${name}: ${reason}`);
  }
}
if (riskCount === 0) console.log(`  ${cols.ok('✓')} 未发现已知风险包`);

// 汇总
console.log(cols.bold(`\n📊 汇总:`));
console.log(`  版本不一致: ${mismatch > 0 ? cols.warn(String(mismatch)) : cols.ok('0')}`);

if (mismatch > 0 || riskCount > 0) {
  console.log(`\n${cols.warn('⚠ 建议调整后再提交代码')}`);
  process.exit(1);
} else {
  console.log(`\n${cols.ok('✅ 依赖检查通过')}`);
}
