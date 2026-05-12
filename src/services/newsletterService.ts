import apiClient from './api';

export interface NewsletterResponse {
  message: string;
}

export async function subscribeToNewsletter(email: string): Promise<NewsletterResponse> {
  const response = await apiClient.post<NewsletterResponse>('/newsletter/subscribe', {
    email,
  });
  return response.data;
}
