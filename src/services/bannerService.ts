import { Banner, BannerPosition, BannerSize } from '../types';

const API_BASE = (() => {
  const raw = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
  return raw.startsWith('http') ? `${raw}/api` : '/api';
})();

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('token');
  return { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };
}

// /spotlights is the same ListBannersHandler as /banners under a name that
// doesn't contain "banner"/"ad" — generic adblock filter lists (EasyList
// etc.) block network requests whose URL matches those terms regardless of
// domain, which silently emptied every public slot for adblock users. Only
// the PUBLIC read path is aliased; /admin/banners (authenticated, not hit
// during normal visitor page loads) is unchanged.
export async function getActiveBanners(position: BannerPosition, afterSectionId?: string): Promise<Banner[]> {
  const params = new URLSearchParams({ positions: position });
  if (afterSectionId) params.set('afterSectionId', afterSectionId);
  try {
    const res = await fetch(`${API_BASE}/spotlights?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : (data.data ?? []);
  } catch {
    return [];
  }
}

// getAllActiveBanners busca todos os banners ativos numa única chamada.
// A home tem vários slots; um único fetch (dedupado pelo React Query) distribui
// os banners em memória, evitando ~10 requests por carregamento de página.
export async function getAllActiveBanners(): Promise<Banner[]> {
  try {
    const res = await fetch(`${API_BASE}/spotlights`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : (data.data ?? []);
  } catch {
    return [];
  }
}

export interface BannerFormData {
  title: string;
  imageUrl: string;
  linkUrl: string;
  openInNewTab: boolean;
  altText?: string;
  positions: BannerPosition[];
  sizeByPosition: Partial<Record<BannerPosition, BannerSize>>;
  afterSectionIds: string[];
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
}

export async function adminGetBanners(position?: BannerPosition): Promise<Banner[]> {
  const params = position ? `?positions=${position}` : '';
  const res = await fetch(`${API_BASE}/admin/banners${params}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Falha ao carregar banners');
  const data = await res.json();
  return Array.isArray(data) ? data : (data.data ?? []);
}

export async function adminCreateBanner(data: BannerFormData): Promise<Banner> {
  const res = await fetch(`${API_BASE}/admin/banners`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao criar banner');
  const result = await res.json();
  return result.data ?? result;
}

export async function adminUpdateBanner(id: number, data: Partial<BannerFormData>): Promise<Banner> {
  const res = await fetch(`${API_BASE}/admin/banners/${id}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao atualizar banner');
  const result = await res.json();
  return result.data ?? result;
}

export async function adminDeleteBanner(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/banners/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Falha ao excluir banner');
}
