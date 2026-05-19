export type Feature = 'news' | 'categories' | 'layout' | 'listings' | 'users';
export type Role = 'author' | 'editor' | 'admin';

export const FEATURE_LABELS: Record<Feature, string> = {
  news:       'Notícias (criar/editar)',
  categories: 'Categorias',
  layout:     'Layout da Home',
  listings:   'Anúncios',
  users:      'Usuários',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Feature[]> = {
  author: ['news'],
  editor: ['news', 'categories'],
  admin:  ['news', 'categories', 'layout', 'listings', 'users'],
};

export function parseRolePermissions(raw: string | undefined): Record<Role, Feature[]> {
  if (!raw) return DEFAULT_ROLE_PERMISSIONS;
  try {
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_ROLE_PERMISSIONS,
      ...parsed,
      admin: DEFAULT_ROLE_PERMISSIONS.admin, // admin always full
    };
  } catch {
    return DEFAULT_ROLE_PERMISSIONS;
  }
}

export function canAccess(
  role: string | undefined,
  feature: Feature,
  permissions: Record<Role, Feature[]>,
): boolean {
  if (!role) return true; // role unknown (backend not returning it yet) → show all
  if (role === 'admin') return true;
  return (permissions[role as Role] ?? []).includes(feature);
}
