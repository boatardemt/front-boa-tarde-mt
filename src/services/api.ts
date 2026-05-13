import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import toast from 'react-hot-toast';

const rawApiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const API_BASE = rawApiUrl.startsWith('http')
  ? `${rawApiUrl}/api`
  : '/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

// Adiciona token JWT em toda requisição
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// === REFRESH TOKEN LOGIC ===
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: any) => void;
  reject: (error: any) => void;
}> = [];

function processQueue(error: any, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return null;
  
  try {
    const response = await axios.post(`${API_BASE}/admin/auth/refresh`, {
      refreshToken,
    }, {
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
    });
    
    const newToken = response.data?.accessToken || response.data?.token;
    if (newToken) {
      localStorage.setItem('token', newToken);
      return newToken;
    }
    return null;
  } catch {
    return null;
  }
}

// Interceptor de resposta
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
    const status = error.response?.status;
    
    // === Rate Limit (429) ===
    if (status === 429) {
      const isLogin = originalRequest.url?.includes('/login');
      toast.error(
        isLogin 
          ? 'Muitas tentativas de login. Aguarde 1 minuto.' 
          : 'Muitas requisições. Aguarde alguns segundos.',
        { id: 'rate-limit', duration: 4000 }
      );
      return Promise.reject(error);
    }
    
    // === Token Expirado (401) ===
    if (status === 401 && !originalRequest._retry) {
      // Não tentar refresh em /login ou /admin/auth/refresh
      if (
        originalRequest.url?.includes('/login') ||
        originalRequest.url?.includes('/auth/refresh')
      ) {
        return Promise.reject(error);
      }
      
      if (isRefreshing) {
        // Aguardar refresh em andamento
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers!.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }
      
      originalRequest._retry = true;
      isRefreshing = true;
      
      try {
        const newToken = await refreshAccessToken();
        
        if (newToken) {
          apiClient.defaults.headers.Authorization = `Bearer ${newToken}`;
          originalRequest.headers!.Authorization = `Bearer ${newToken}`;
          processQueue(null, newToken);
          return apiClient(originalRequest);
        } else {
          // Refresh falhou - logout
          processQueue(error, null);
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          
          if (window.location.pathname.startsWith('/admin')) {
            toast.error('Sessão expirada. Faça login novamente.');
            window.location.href = '/admin';
          }
          return Promise.reject(error);
        }
      } catch (refreshError) {
        processQueue(refreshError, null);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;
