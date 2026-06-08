import mysql from 'mysql2/promise';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function runMigration() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'mysql@1234',
    database: 'ai_platform',
    multipleStatements: true,
  });

  try {
    const sql = readFileSync(resolve(__dirname, './src/database/migrations/init.sql'), 'utf8');
    await connection.query(sql);
    console.log('数据库迁移成功！');
  } finally {
    await connection.end();
  }
}

runMigration().catch(console.error);
