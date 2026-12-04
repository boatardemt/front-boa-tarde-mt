import apiClient from './api';

export type AntiBotPurpose = 'comment' | 'login' | 'forgot-password' | 'reset-password';

export async function getAntiBotToken(purpose: AntiBotPurpose, slug?: string): Promise<string> {
  const { data } = await apiClient.get<{ token: string }>('/antibot/token', {
    params: { purpose, ...(slug ? { slug } : {}) },
  });
  if (!data?.token) throw new Error('Não foi possível preparar o formulário. Atualize a página.');
  return data.token;
}
