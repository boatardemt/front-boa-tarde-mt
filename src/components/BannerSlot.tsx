import { useQuery } from '@tanstack/react-query';
import { getActiveBanners } from '../services/bannerService';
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
  const { data: banners = [] } = useQuery({
    queryKey: ['banners', position, afterSectionId ?? ''],
    queryFn: () => getActiveBanners(position, afterSectionId),
    staleTime: 5 * 60 * 1000,
  });

  const banner = banners[0];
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
