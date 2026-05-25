export type Feature = 'news' | 'categories' | 'layout' | 'listings' | 'users' | 'banners' | 'storage';
export type Role = string;

export const ALL_FEATURES: Feature[] = ['news', 'categories', 'layout', 'listings', 'users', 'banners', 'storage'];

export const KNOWN_ROLES = ['admin', 'author', 'editor'] as const;

export const FEATURE_LABELS: Record<Feature, string> = {
  news:       'Notícias (criar/editar)',
  categories: 'Categorias',
  layout:     'Layout da Home',
  listings:   'Anúncios de Vendas',
  users:      'Usuários',
  banners:    'Banners de Anúncios',
  storage:    'Storage (imagens)',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<string, Feature[]> = {
  author: ['news'],
  editor: ['news', 'categories'],
  admin:  ['news', 'categories', 'layout', 'listings', 'users', 'banners', 'storage'],
};

export function normalizeRole(role: string | undefined | null): string {
  return (role ?? '').toLowerCase().trim();
}

export function parseRolePermissions(raw: string | undefined): Record<string, Feature[]> {
  if (!raw) return { ...DEFAULT_ROLE_PERMISSIONS };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, Feature[]> = { ...DEFAULT_ROLE_PERMISSIONS };
    for (const [k, v] of Object.entries(parsed)) {
      const role = normalizeRole(k);
      if (!role || role === 'admin') continue;
      if (!Array.isArray(v)) continue;
      out[role] = v.filter((f): f is Feature => ALL_FEATURES.includes(f as Feature));
    }
    out.admin = DEFAULT_ROLE_PERMISSIONS.admin;
    return out;
  } catch {
    return { ...DEFAULT_ROLE_PERMISSIONS };
  }
}

export function featuresFor(role: string | undefined, perms: Record<string, Feature[]>): Feature[] {
  const r = normalizeRole(role);
  if (!r) return [];
  if (r === 'admin') return ALL_FEATURES;
  return perms[r] ?? [];
}

export function canAccess(
  role: string | undefined,
  feature: Feature,
  permissions: Record<string, Feature[]>,
): boolean {
  const r = normalizeRole(role);
  if (!r) return false;
  if (r === 'admin') return true;
  return (permissions[r] ?? []).includes(feature);
}
