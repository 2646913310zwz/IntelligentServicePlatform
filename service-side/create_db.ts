import mysql from 'mysql2/promise';

async function createDatabase() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'mysql@1234',
  });

  try {
    await connection.execute(
      'CREATE DATABASE IF NOT EXISTS ai_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',
    );
    console.log('数据库 ai_platform 创建成功！');
  } finally {
    await connection.end();
  }
}

createDatabase().catch(console.error);
