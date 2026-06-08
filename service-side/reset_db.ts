import mysql from 'mysql2/promise';

async function resetDatabase() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'mysql@1234',
    database: 'agent_base',
  });

  try {
    console.log('开始清空 agent_base 数据库...');

    await connection.execute('SET FOREIGN_KEY_CHECKS = 0');

    const tables = [
      'human_feedback', 'evaluation_metrics', 'evaluation_runs',
      'llm_cost_logs', 'user_quota', 'safety_rules', 'prompt_templates',
      'marketplace_installs', 'integrations', 'agent_checkpoints',
      'agents', 'workflow_executions', 'workflows', 'document_chunks',
      'documents', 'knowledge_bases', 'messages', 'chat_sessions',
      'user_memory', 'memory_graph', 'tools', 'users', 'organizations',
    ];

    for (const table of tables) {
      await connection.execute(`DELETE FROM ${table}`);
      console.log(`已清空 ${table}`);
    }

    await connection.execute('SET FOREIGN_KEY_CHECKS = 1');
    console.log('\n数据库清空完成！现在可以重新注册了。');
  } finally {
    await connection.end();
  }
}

resetDatabase().catch(console.error);
