import apiClient from './api';

export interface NewsletterResponse {
  status: string;
  message: string;
  data?: { email: string };
}

export async function subscribeToNewsletter(email: string): Promise<NewsletterResponse> {
  const response = await apiClient.post<NewsletterResponse>('/newsletter/subscribe', { email });
  return response.data;
}
