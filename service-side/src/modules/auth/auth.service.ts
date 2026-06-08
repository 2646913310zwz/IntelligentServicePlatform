import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { config } from '../../config/index.js';
import { AppError } from '../../middlewares/errorHandler.js';
import type { IUser, IOrganization } from '../../types/models.js';

interface RegisterInput {
  username: string;
  email: string;
  password: string;
  display_name: string;
  organization_name: string;
}

interface LoginResult {
  user: Omit<IUser, 'password_hash'>;
  token: string;
}

export async function register(input: RegisterInput): Promise<{ user: Omit<IUser, 'password_hash'>; token: string }> {
  const existing = await query<IUser>('SELECT id FROM users WHERE email = ? OR username = ?', [input.email, input.username]);
  if (existing.rows.length > 0) {
    throw new AppError(409, 'DUPLICATE_USER', '用户名或邮箱已存在');
  }

  const orgId = uuidv4();
  await execute(
    'INSERT INTO organizations (id, name, slug) VALUES (?, ?, ?)',
    [orgId, input.organization_name, input.organization_name.toLowerCase().replace(/\s+/g, '-')],
  );

  const userId = uuidv4();
  const passwordHash = await bcrypt.hash(input.password, 12);

  await execute(
    `INSERT INTO users (id, organization_id, username, email, password_hash, display_name, role)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, orgId, input.username, input.email, passwordHash, input.display_name, 'admin'],
  );

  const result = await query<IUser>('SELECT * FROM users WHERE id = ?', [userId]);
  const user = result.rows[0]!;
  const token = generateToken(user);

  const { password_hash, ...safeUser } = user;
  return { user: safeUser as Omit<IUser, 'password_hash'>, token };
}

export async function login(email: string, password: string): Promise<LoginResult> {
  const result = await query<IUser>('SELECT * FROM users WHERE email = ?', [email]);
  const user = result.rows[0];
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', '邮箱或密码错误');
  }

  if (user.status !== 'active') {
    throw new AppError(403, 'USER_DISABLED', '用户已被禁用');
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', '邮箱或密码错误');
  }

  await execute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  const token = generateToken(user);
  const { password_hash, ...safeUser } = user;

  return { user: safeUser as Omit<IUser, 'password_hash'>, token };
}

export async function getProfile(userId: string): Promise<Omit<IUser, 'password_hash'>> {
  const result = await query<IUser>('SELECT * FROM users WHERE id = ?', [userId]);
  const user = result.rows[0];
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', '用户不存在');
  }
  const { password_hash, ...safeUser } = user;
  return safeUser as Omit<IUser, 'password_hash'>;
}

export async function updateProfile(
  userId: string,
  updates: { display_name?: string; avatar_url?: string },
): Promise<Omit<IUser, 'password_hash'>> {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.display_name !== undefined) {
    fields.push('display_name = ?');
    values.push(updates.display_name);
  }
  if (updates.avatar_url !== undefined) {
    fields.push('avatar_url = ?');
    values.push(updates.avatar_url || null);
  }

  if (fields.length === 0) return getProfile(userId);

  fields.push('updated_at = NOW()');
  values.push(userId);

  await execute(
    `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
    values,
  );

  return getProfile(userId);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const result = await query<IUser>('SELECT * FROM users WHERE id = ?', [userId]);
  const user = result.rows[0];
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', '用户不存在');

  const valid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!valid) throw new AppError(400, 'WRONG_PASSWORD', '当前密码错误');

  const newHash = await bcrypt.hash(newPassword, 12);
  await execute('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [newHash, userId]);
}

function generateToken(user: IUser): string {
  return jwt.sign(
    { userId: user.id, organizationId: user.organization_id, role: user.role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn },
  );
}
