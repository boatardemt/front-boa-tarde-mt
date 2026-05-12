import apiClient from './api';
import { Category } from '../types';

export async function listCategories(showInSidebarOnly = false): Promise<Category[]> {
  const response = await apiClient.get<any>('/categories', {
    params: showInSidebarOnly ? { showInSidebar: true } : {},
  });
  const data = response.data?.data || response.data;
  return Array.isArray(data) ? data : [];
}

export async function getCategoryBySlug(slugOrId: string): Promise<Category> {
  const response = await apiClient.get<Category>(`/category/${slugOrId}`);
  const data = (response.data as any).data || response.data;
  return data;
}

export async function createCategory(data: Partial<Category>): Promise<Category> {
  const response = await apiClient.post<Category>('/admin/categories', data);
  return response.data;
}

export async function updateCategory(
  id: string | number,
  data: Partial<Category>
): Promise<Category> {
  const cleanId = id.toString().replace('cat_', '');
  const response = await apiClient.put<Category>(`/admin/categories/${cleanId}`, data);
  return response.data;
}

export async function deleteCategory(id: string | number): Promise<boolean> {
  const cleanId = id.toString().replace('cat_', '');
  await apiClient.delete(`/admin/categories/${cleanId}`);
  return true;
}
