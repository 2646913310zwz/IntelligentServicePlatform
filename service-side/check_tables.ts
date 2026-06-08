import mysql from 'mysql2/promise';

async function checkTableStructure() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'mysql@1234',
    database: 'agent_base',
  });

  try {
    const tables = ['users', 'organizations', 'agents', 'conversations', 'messages', 'workflows'];

    for (const table of tables) {
      try {
        const [desc] = await connection.execute(`DESCRIBE ${table}`);
        console.log(`\n=== ${table} 表结构 ===`);
        console.table(desc);
      } catch {
        console.log(`\n=== ${table} 表不存在 ===`);
      }
    }

    try {
      const [users] = await connection.execute('SELECT id, username, email FROM users LIMIT 5');
      console.log('\n=== 现有用户 ===');
      console.table(users);
    } catch {
      console.log('\n无法查询 users 表');
    }
  } finally {
    await connection.end();
  }
}

checkTableStructure().catch(console.error);
