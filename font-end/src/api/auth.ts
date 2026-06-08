import api from './client';
import type { ApiResponse, User } from '../types';

export async function login(email: string, password: string): Promise<{ user: User; token: string }> {
  const res = await api.post<ApiResponse<{ user: User; token: string }>>('/auth/login', { email, password });
  return res.data.data!;
}

export async function register(data: {
  username: string;
  email: string;
  password: string;
  display_name: string;
  organization_name: string;
}): Promise<{ user: User; token: string }> {
  const res = await api.post<ApiResponse<{ user: User; token: string }>>('/auth/register', data);
  return res.data.data!;
}

export async function getProfile(): Promise<User> {
  const res = await api.get<ApiResponse<User>>('/auth/profile');
  return res.data.data!;
}

export async function updateProfile(data: Partial<User>): Promise<User> {
  const res = await api.put<ApiResponse<User>>('/auth/profile', data);
  return res.data.data!;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api.put('/auth/change-password', { current_password: currentPassword, new_password: newPassword });
}
