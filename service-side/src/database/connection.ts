import mysql from 'mysql2/promise';
import { config } from '../config/index.js';

const pool = mysql.createPool({
  host: config.database.host,
  port: config.database.port,
  database: config.database.name,
  user: config.database.user,
  password: config.database.password,
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 0,
});

export async function query<T = mysql.RowDataPacket>(
  text: string,
  params?: unknown[],
): Promise<{ rows: T[] }> {
  const [rows] = await pool.query(text, params ?? []);
  return { rows: rows as T[] };
}

export async function execute(
  text: string,
  params?: unknown[],
): Promise<mysql.ResultSetHeader> {
  const [result] = await pool.query(text, params ?? []);
  return result as mysql.ResultSetHeader;
}

export async function testConnection(): Promise<boolean> {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    return true;
  } catch {
    return false;
  }
}

export default pool;
