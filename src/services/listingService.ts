import apiClient from './api';
import { Listing } from '../types';

export async function listListings(): Promise<Listing[]> {
  const response = await apiClient.get<Listing[] | { data: Listing[] }>('/listings', {
    params: { _t: Date.now() },
  });
  const data = (response.data as any).data || response.data;
  return Array.isArray(data) ? data : [];
}

export async function listAdminListings(): Promise<Listing[]> {
  const response = await apiClient.get<Listing[] | { data: Listing[] }>('/admin/listings', {
    params: { _t: Date.now() },
  });
  const data = (response.data as any).data || response.data;
  return Array.isArray(data) ? data : [];
}

export async function getListingById(id: string | number): Promise<Listing> {
  const response = await apiClient.get<Listing | { data: Listing }>(`/listings/${id}`);
  return (response.data as any).data || response.data;
}

export async function createListing(data: Partial<Listing>): Promise<Listing> {
  const response = await apiClient.post<Listing | { data: Listing }>('/admin/listings', data);
  return (response.data as any).data || response.data;
}

export async function updateListing(id: string | number, data: Partial<Listing>): Promise<Listing> {
  const response = await apiClient.patch<Listing | { data: Listing }>(`/admin/listings/${id}`, data);
  return (response.data as any).data || response.data;
}

export async function deleteListing(id: string | number): Promise<boolean> {
  await apiClient.delete(`/admin/listings/${id}`);
  return true;
}
