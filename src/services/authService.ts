import apiClient from './api';
import { User } from '../types';

export interface LoginCredentials {
  email: string;
  password: string;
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
  const user = response.data?.user;
  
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
  const response = await apiClient.get<User>('/admin/me');
  return response.data;
}

export async function updateMe(data: Partial<User>): Promise<User> {
  const response = await apiClient.put<User>('/admin/me', data);
  return response.data;
}

export async function getUsers(): Promise<User[]> {
  const response = await apiClient.get<User[]>('/admin/users');
  return Array.isArray(response.data) ? response.data : [];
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

export async function forgotPassword(email: string): Promise<void> {
  await apiClient.post('/auth/forgot-password', { email });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await apiClient.post('/auth/reset-password', { token, newPassword });
}

export async function createUser(data: { name: string; email: string; password: string; role: string }): Promise<User> {
  const response = await apiClient.post<User | { data: User }>('/admin/users', data);
  return (response.data as any).data || response.data;
}

export async function updateUserRole(id: string | number, role: string): Promise<User> {
  const response = await apiClient.patch<User | { data: User }>(`/admin/users/${id}`, { role });
  return (response.data as any).data || response.data;
}

export async function deleteUser(id: string | number): Promise<boolean> {
  await apiClient.delete(`/admin/users/${id}`);
  return true;
}

// Alias para retrocompatibilidade
export const logout = logoutApi;
