import mysql from 'mysql2/promise';

async function checkDatabase() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'mysql@1234',
    database: 'agent_base',
  });

  try {
    console.log('检查 users 表结构:');
    const [usersDesc] = await connection.execute('DESCRIBE users');
    console.table(usersDesc);

    console.log('\n检查现有用户:');
    const [users] = await connection.execute('SELECT id, username, email FROM users LIMIT 5');
    console.table(users);

    console.log('\n检查 organizations 表结构:');
    const [orgsDesc] = await connection.execute('DESCRIBE organizations');
    console.table(orgsDesc);

    console.log('\n检查现有组织:');
    const [orgs] = await connection.execute('SELECT id, name, slug FROM organizations LIMIT 5');
    console.table(orgs);
  } finally {
    await connection.end();
  }
}

checkDatabase().catch(console.error);
