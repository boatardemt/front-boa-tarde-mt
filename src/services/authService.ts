import apiClient from './api';
import { User } from '../types';

function normalizeUserRole<T extends { role?: string } | null | undefined>(u: T): T {
  if (!u || typeof (u as any).role !== 'string') return u;
  return { ...(u as any), role: ((u as any).role as string).toLowerCase().trim() } as T;
}

export interface LoginCredentials {
  email: string;
  password: string;
  website: string;
  antiBotToken: string;
}

export interface LoginResponse {
  token: string;
  refreshToken?: string;
  user: User;
}

export async function login(credentials: LoginCredentials): Promise<LoginResponse> {
  const response = await apiClient.post<any>('/login', credentials);
  
  // Backend retorna { token, user } ou { accessToken, refreshToken, user }
  const token = response.data?.token || response.data?.accessToken;
  const refreshToken = response.data?.refreshToken;
  const user = normalizeUserRole(response.data?.user);

  if (!token) {
    throw new Error('Token não retornado pela API');
  }

  localStorage.setItem('token', token);
  if (refreshToken) {
    localStorage.setItem('refreshToken', refreshToken);
  }
  if (user) {
    localStorage.setItem('user', JSON.stringify(user));
  }

  return { token, refreshToken, user };
}

export async function getMe(): Promise<User> {
  const response = await apiClient.get<any>('/admin/me');
  const raw = response.data?.data ?? response.data;
  const u = normalizeUserRole(raw) as User;
  localStorage.setItem('user', JSON.stringify(u));
  return u;
}

export async function updateMe(data: Partial<User>): Promise<User> {
  const response = await apiClient.put<any>('/admin/me', data);
  const raw = response.data?.user ?? response.data?.data ?? response.data;
  return normalizeUserRole(raw) as User;
}

export async function getUsers(): Promise<User[]> {
  const response = await apiClient.get<User[]>('/admin/users');
  const arr = Array.isArray(response.data) ? response.data : [];
  return arr.map(u => normalizeUserRole(u) as User);
}

export async function logoutApi(): Promise<void> {
  try {
    await apiClient.post('/admin/logout');
  } catch (err) {
    // Ignorar erro - usuário já está fazendo logout
    console.warn('Erro ao notificar logout no backend:', err);
  } finally {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
  }
}

export async function forgotPassword(email: string, antiBotToken: string, website = ''): Promise<void> {
	await apiClient.post('/auth/forgot-password', { email, antiBotToken, website });
}

export async function resetPassword(
  credential: { token?: string; code?: string },
  newPassword: string,
  antiBotToken: string,
  website = '',
): Promise<void> {
	await apiClient.post('/auth/reset-password', { ...credential, newPassword, antiBotToken, website });
}

export async function createUser(data: { name: string; email: string; password: string; role: string }): Promise<User> {
  const payload = { ...data, role: (data.role || 'author').toLowerCase().trim() };
  const response = await apiClient.post<User | { data: User }>('/admin/users', payload);
  const u = (response.data as any).data || response.data;
  return normalizeUserRole(u) as User;
}

export async function updateUserRole(id: string | number, role: string): Promise<User> {
  const response = await apiClient.patch<User | { data: User }>(`/admin/users/${id}`, {
    role: role.toLowerCase().trim(),
  });
  const u = (response.data as any).data || response.data;
  return normalizeUserRole(u) as User;
}

export async function deleteUser(id: string | number): Promise<boolean> {
  await apiClient.delete(`/admin/users/${id}`);
  return true;
}

// Alias para retrocompatibilidade
export const logout = logoutApi;
