import { useQuery } from '@tanstack/react-query';
import { getAllActiveBanners } from '../services/bannerService';
import { BannerPosition, BannerSize } from '../types';
import { imgSrc } from '../lib/imgUtils';
import { useIsMobile } from '../hooks/useMediaQuery';

const SIZE_DIMENSIONS: Record<BannerSize, { width: number; height: number }> = {
  leaderboard:       { width: 728,  height: 90  },
  mobile_banner:     { width: 320,  height: 50  },
  medium_rectangle:  { width: 300,  height: 250 },
  half_page:         { width: 300,  height: 600 },
  billboard:         { width: 970,  height: 250 },
};

// Above-the-fold slots reserve their expected height while the banners query is
// still in flight, so a banner that arrives after first paint doesn't push the
// page down (CLS). Only slots that render before the fold need this — below-fold
// slots stay collapsed to avoid an empty gap when no banner is configured.
const LOADING_RESERVE: Partial<Record<BannerPosition, BannerSize>> = {
  home_top: 'mobile_banner',
};

interface Props {
  position: BannerPosition;
  afterSectionId?: string;
  className?: string;
}

export default function BannerSlot({ position, afterSectionId, className }: Props) {
  const isMobile = useIsMobile();

  // Query única compartilhada por todos os slots (React Query dedupa pela queryKey):
  // 1 fetch por página em vez de 1 por slot. Filtragem por posição é em memória.
  const { data: allBanners = [], isLoading } = useQuery({
    queryKey: ['banners', 'all'],
    queryFn: getAllActiveBanners,
    staleTime: 5 * 60 * 1000,
  });

  const candidates = allBanners.filter(
    (b) =>
      b.positions?.includes(position) &&
      (!afterSectionId || b.afterSectionIds?.includes(afterSectionId)) &&
      b.sizeByPosition?.[position],
  );

  // Mobile prefers a banner actually sized for mobile at this position, but
  // falls back to a desktop-sized one (resized) rather than showing nothing.
  // Desktop never falls back to mobile_banner — 320x50 stretched to a
  // leaderboard/billboard width would be too small/blurry to be useful.
  const banner = isMobile
    ? candidates.find((b) => b.sizeByPosition![position] === 'mobile_banner')
      ?? candidates.find((b) => b.sizeByPosition![position] !== 'mobile_banner')
    : candidates.find((b) => b.sizeByPosition![position] !== 'mobile_banner');

  if (!banner) {
    // Reserve the expected height for known above-the-fold slots while loading.
    const reserve = isLoading ? LOADING_RESERVE[position] : undefined;
    if (reserve) {
      return <div className={className} style={{ minHeight: SIZE_DIMENSIONS[reserve].height }} aria-hidden />;
    }
    return null;
  }

  const size = banner.sizeByPosition?.[position];
  if (!size) return null;
  const dims = SIZE_DIMENSIONS[size];

  return (
    <div className={`flex justify-center ${className ?? ''}`}>
      <a
        href={banner.linkUrl}
        target={banner.openInNewTab ? '_blank' : '_self'}
        rel="noopener noreferrer"
        title={banner.altText || banner.title}
        style={{ display: 'block', maxWidth: '100%', width: dims.width }}
      >
        {/* width/height attrs let the browser reserve the box height from the
            intrinsic ratio before the image loads — no decode-time shift. */}
        <img
          src={imgSrc(banner.imageUrl, dims.width)}
          alt={banner.altText || banner.title}
          width={dims.width}
          height={dims.height}
          style={{ width: '100%', height: 'auto', maxHeight: dims.height, objectFit: 'contain' }}
          loading="lazy"
        />
      </a>
    </div>
  );
}
