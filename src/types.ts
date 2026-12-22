// Tipos padronizados para a API Boa Tarde MT

export interface User {
  id: number;
  name: string;
  bio?: string;
  email?: string;           // Apenas em endpoints autenticados
  avatar?: string;
  createdAt?: string;
  updatedAt?: string;
  role?: 'admin' | 'editor' | 'author';
}

export interface PublicUser {
  id: number;
  name: string;
  avatar?: string;
}

export interface Category {
  id: string;               // "cat_1", "cat_2", etc
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  showInSidebar?: boolean;
  order?: number;
  postCount?: number;
}

export interface Tag {
  id: number;
  name: string;
  slug?: string;
}

export interface Article {
  id: number;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  coverImage?: string;
  imageCaption?: string;
  whatsappUrl?: string;
  whatsappPrompt?: string;
  whatsappButtonLabel?: string;
  whatsappButtonColor?: string;
  status: 'published' | 'scheduled' | 'draft' | 'archived' | 'private';
  featured: boolean;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  viewCount?: number;
  author: PublicUser | User;
  categories: Category[];
  tags?: Tag[];
}

// Tipo normalizado (após normalizeArticle)
export interface NormalizedArticle {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  image: string;
  imageCaption: string;
  whatsappUrl: string;
  whatsappPrompt: string;
  whatsappButtonLabel: string;
  whatsappButtonColor: string;
  publishedAt: Date;
  updatedAt: Date;
  tags: string[];
  formattedDate: string;
  readTime: string;
  status: string;
  featured: boolean;
  viewCount: number;
  author: {
    id: number;
    name: string;
    slug?: string;
    avatar?: string;
  };
  categories: Array<{ id: string; name: string; slug?: string }>;
  primaryCategory: { id: string; name: string; slug?: string };
}

export interface Listing {
  id: number;
  title: string;
  slug: string;
  description: string;
  price: number | null;
  coverImage?: string;
  images?: string[];
  videoUrl?: string;
  whatsapp?: string;
  phone?: string;
  email?: string;
  status: 'active' | 'sold' | 'draft';
  category?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type BannerPosition =
  | 'home_top'
  | 'home_between_sections'
  | 'category_top'
  | 'article_top'
  | 'article_after_content'
  | 'sidebar';

export type BannerSize =
  | 'leaderboard'
  | 'mobile_banner'
  | 'medium_rectangle'
  | 'half_page'
  | 'billboard';

export interface Banner {
  id: number;
  title: string;
  imageUrl: string;
  linkUrl: string;
  openInNewTab: boolean;
  altText?: string;
  positions: BannerPosition[];
  sizeByPosition: Partial<Record<BannerPosition, BannerSize>>;
  afterSectionIds?: string[];
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeedItem {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  publishedAt: string;
  author: {
    name: string;
    avatar?: string;
  };
  categories: Array<{ id: string; name: string }>;
}
