import { useQuery } from '@tanstack/react-query';
import { getAllActiveBanners } from '../services/bannerService';
import { BannerPosition, BannerSize } from '../types';
import { imgSrc } from '../lib/imgUtils';

const SIZE_DIMENSIONS: Record<BannerSize, { width: number; height: number }> = {
  leaderboard:       { width: 728,  height: 90  },
  mobile_banner:     { width: 320,  height: 50  },
  medium_rectangle:  { width: 300,  height: 250 },
  half_page:         { width: 300,  height: 600 },
  billboard:         { width: 970,  height: 250 },
};

interface Props {
  position: BannerPosition;
  afterSectionId?: string;
  className?: string;
}

export default function BannerSlot({ position, afterSectionId, className }: Props) {
  // Query única compartilhada por todos os slots (React Query dedupa pela queryKey):
  // 1 fetch por página em vez de 1 por slot. Filtragem por posição é em memória.
  const { data: allBanners = [] } = useQuery({
    queryKey: ['banners', 'all'],
    queryFn: getAllActiveBanners,
    staleTime: 5 * 60 * 1000,
  });

  const banner = allBanners.find(
    (b) =>
      b.positions?.includes(position) &&
      (!afterSectionId || b.afterSectionIds?.includes(afterSectionId)) &&
      b.sizeByPosition?.[position],
  );
  if (!banner) return null;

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
        <img
          src={imgSrc(banner.imageUrl, dims.width)}
          alt={banner.altText || banner.title}
          style={{ width: '100%', height: 'auto', maxHeight: dims.height, objectFit: 'contain' }}
          loading="lazy"
        />
      </a>
    </div>
  );
}
