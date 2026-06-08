/**
 * 数据库健康检查
 * 用法: npx tsx scripts/db-health.ts
 * 检查: 数据库连通性、表结构完整性、索引情况、数据量统计
 */

import { createPool, Pool } from 'mysql2/promise';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import * as dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '../../..');

const cols = {
  ok: (s: string) => `\x1b[32m${s}\x1b[0m`,
  warn: (s: string) => `\x1b[33m${s}\x1b[0m`,
  err: (s: string) => `\x1b[31m${s}\x1b[0m`,
  dim: (s: string) => `\x1b[90m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
};

// 加载 .env
const envPath = resolve(root, 'service-side', '.env');
if (existsSync(envPath)) {
  dotenv.config({ path: envPath });
  console.log(`${cols.ok('✓')} 已加载: ${cols.dim(envPath)}`);
} else {
  console.log(`${cols.warn('⚠')} 未找到 .env 文件`);
}

const EXPECTED_TABLES = [
  'organizations',
  'users',
  'chat_sessions',
  'messages',
  'agents',
  'agent_knowledge_bases',
  'agent_tools',
  'workflows',
  'workflow_executions',
  'knowledge_bases',
  'knowledge_documents',
  'knowledge_chunks',
  'tools',
  'user_memory',
  'user_quota',
  'cost_records',
  'agent_templates',
  'workflow_templates',
  'prompt_templates',
  'evaluation_runs',
  'evaluation_results',
  'user_feedback',
  'integrations',
  'safety_policies',
  'api_keys',
];

async function main() {
  let pool: Pool | null = null;
  try {
    pool = createPool({
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 3306),
      user: process.env.DB_USER ?? 'root',
      password: process.env.DB_PASSWORD ?? '',
      database: process.env.DB_NAME ?? 'ai_platform',
      waitForConnections: true,
      connectionLimit: 2,
    });

    // 1. 连通性测试
    console.log(cols.bold('\n🔗 数据库连接测试...'));
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log(`  ${cols.ok('✓')} ${process.env.DB_NAME ?? 'ai_platform'} @ ${process.env.DB_HOST}:${process.env.DB_PORT}`);

    // 2. 表结构检查
    console.log(cols.bold('\n📋 表结构检查...'));
    const [rows] = await pool.query('SHOW TABLES') as [any[], any];
    const actualTables = rows.map((r: any) => Object.values(r)[0] as string);

    let missing = 0;
    for (const table of EXPECTED_TABLES) {
      if (actualTables.includes(table)) {
        console.log(`  ${cols.ok('✓')} ${table}`);
      } else {
        missing++;
        console.log(`  ${cols.err('✗')} ${table} ${cols.err('— 缺失!')}`);
      }
    }

    // 列出意外表
    const extra = actualTables.filter((t: string) => !EXPECTED_TABLES.includes(t));
    if (extra.length > 0) {
      console.log(`\n  ${cols.dim('意外表:')} ${extra.join(', ')}`);
    }

    // 3. 数据量统计
    console.log(cols.bold('\n📊 数据量统计...'));
    const statTables = ['organizations', 'users', 'chat_sessions', 'messages', 'agents',
      'workflows', 'knowledge_bases', 'knowledge_documents', 'tools', 'user_memory',
      'cost_records', 'prompt_templates', 'integrations'];
    
    for (const table of statTables) {
      if (!actualTables.includes(table)) continue;
      try {
        const [countRows] = await pool.query(`SELECT COUNT(*) as cnt FROM \`${table}\``) as [any[], any];
        const cnt = countRows[0]?.cnt ?? 0;
        const icon = cnt > 0 ? cols.ok('✓') : cols.dim('○');
        console.log(`  ${icon} ${table}: ${cnt} 条`);
      } catch {
        console.log(`  ${cols.warn('?')} ${table}: 查询失败`);
      }
    }

    // 4. 索引检查（关键列）
    console.log(cols.bold('\n🔍 关键索引检查...'));
    const keyIndexes: Record<string, string[]> = {
      messages: ['session_id', 'created_at'],
      cost_records: ['organization_id', 'user_id'],
      knowledge_chunks: ['document_id'],
    };

    for (const [table, cols2] of Object.entries(keyIndexes)) {
      if (!actualTables.includes(table)) continue;
      try {
        const [idxRows] = await pool.query(`SHOW INDEX FROM \`${table}\``) as [any[], any];
        const indexed = new Set(idxRows.map((r: any) => r.Column_name));
        for (const col of cols2) {
          if (indexed.has(col)) {
            console.log(`  ${cols.ok('✓')} ${table}.${col}`);
          } else {
            console.log(`  ${cols.warn('⚠')} ${table}.${col} ${cols.warn('— 建议加索引')}`);
          }
        }
      } catch {
        // skip
      }
    }

    // 汇总
    console.log(cols.bold('\n📊 汇总:'));
    console.log(`  缺失表: ${missing > 0 ? cols.err(String(missing)) : cols.ok('0')}`);
    console.log(`  总表数: ${actualTables.length} (预期 ${EXPECTED_TABLES.length})`);

    if (missing > 0) {
      console.log(`\n${cols.warn('⚠ 部分表缺失，运行 init.sql 或重启服务')}`);
      process.exit(1);
    } else {
      console.log(`\n${cols.ok('✅ 数据库检查通过')}`);
    }

  } catch (error) {
    console.log(cols.err(`\n❌ 数据库连接失败:`));
    console.log(`  ${cols.err((error as Error).message)}`);
    process.exit(1);
  } finally {
    if (pool) await pool.end();
  }
}

main();
