/**
 * .env 配置校验
 * 用法: npx tsx scripts/env-validate.ts [path/to/.env]
 * 检查: 必填项是否缺失、API Key/BASE_URL 格式、端口冲突等
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '../../..');

const cols = {
  ok: (s: string) => `\x1b[32m${s}\x1b[0m`,
  warn: (s: string) => `\x1b[33m${s}\x1b[0m`,
  err: (s: string) => `\x1b[31m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
};

type Severity = 'error' | 'warn';
interface Check {
  key: string;
  severity: Severity;
  message: string;
}

function parseDotenv(path: string): Record<string, string> {
  const content = readFileSync(path, 'utf-8');
  const vars: Record<string, string> = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('rem')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}

function check(env: Record<string, string>, envPath: string): Check[] {
  const results: Check[] = [];

  // === 必填项检查 ===
  const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD',
    'REDIS_HOST', 'REDIS_PORT',
    'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'OPENAI_MODEL',
    'JWT_SECRET'];
  
  for (const key of required) {
    if (!env[key]) {
      results.push({ key, severity: 'error', message: `必填环境变量未设置` });
      continue;
    }
    results.push({ key, severity: 'error', message: `${cols.ok('✓')} 已设置` });
  }

  // === 数据库端口 ===
  if (env.DB_PORT && isNaN(Number(env.DB_PORT))) {
    results.push({ key: 'DB_PORT', severity: 'error', message: `端口号无效: ${env.DB_PORT}` });
  }

  // === AI BASE_URL 检查（常见错误） ===
  const baseUrl = env.OPENAI_BASE_URL ?? '';
  if (baseUrl.includes('/chat/completions')) {
    results.push({
      key: 'OPENAI_BASE_URL',
      severity: 'error',
      message: 'BASE_URL 包含了 /chat/completions 路径（OpenAI SDK 会自动追加），会导致 404 错误',
    });
  }

  // === API Key 长度检查 ===
  const apiKey = env.OPENAI_API_KEY ?? '';
  if (apiKey.length < 10) {
    results.push({ key: 'OPENAI_API_KEY', severity: 'warn', message: 'API Key 长度过短，可能无效' });
  }

  // === JWT Secret 安全性 ===
  if (env.JWT_SECRET === 'dev-secret' || env.JWT_SECRET === 'your-jwt-secret-key-change-in-production') {
    results.push({ key: 'JWT_SECRET', severity: 'warn', message: '使用了默认 JWT Secret，生产环境请更换' });
  }

  // === 日志级别 ===
  if (env.LOG_LEVEL && !['debug', 'info', 'warn', 'error'].includes(env.LOG_LEVEL)) {
    results.push({ key: 'LOG_LEVEL', severity: 'warn', message: `无效的日志级别: ${env.LOG_LEVEL}` });
  }

  // === .env.example 是否存在 ===
  const examplePath = envPath.replace('.env', '.env.example');
  if (!existsSync(examplePath)) {
    results.push({ key: '.env.example', severity: 'warn', message: '缺少 .env.example 模板文件' });
  }

  return results;
}

// ==== 主逻辑 ====
const envPath = process.argv[2] || resolve(root, 'service-side', '.env');

if (!existsSync(envPath)) {
  console.log(`${cols.err('✗')} 未找到文件: ${envPath}`);
  process.exit(1);
}

const env = parseDotenv(envPath);
const checks = check(env, envPath);

const errors = checks.filter((c) => c.severity === 'error' && c.message.includes('✓') === false);
const warns = checks.filter((c) => c.severity === 'warn');

console.log(cols.bold(`📂 ${envPath}`));
console.log(cols.bold(`\n配置项检查 (共 ${Object.keys(env).length} 项):`));

for (const c of checks) {
  if (c.message.includes('✓')) continue;
  const icon = c.severity === 'error' ? cols.err('✗') : cols.warn('⚠');
  console.log(`  ${icon} ${c.key}: ${c.message}`);
}

console.log(cols.bold('\n📊 汇总:'));
console.log(`  错误: ${errors.length > 0 ? cols.err(String(errors.length)) : cols.ok('0')}`);
console.log(`  警告: ${warns.length > 0 ? cols.warn(String(warns.length)) : cols.ok('0')}`);

if (errors.length > 0) {
  console.log(`\n${cols.err('❌ 存在配置错误，需要修复')}`);
  process.exit(1);
} else if (warns.length > 0) {
  console.log(`\n${cols.warn('⚠ 配置可用，但存在警告')}`);
} else {
  console.log(`\n${cols.ok('✅ 配置完美')}`);
}
