import { useState } from 'react';
import { Play } from 'lucide-react';
import { youtubeThumbnail } from '../lib/youtube';

interface YouTubeFacadeProps {
  videoId: string;
  title: string;
  className?: string;
}

// Click-to-play facade: only a static <img> thumbnail loads on render.
// The YouTube iframe (and its heavy JS payload) mounts only after user
// interaction, keeping LCP/TBT low — same pattern used by LiveBanner.
export default function YouTubeFacade({ videoId, title, className = '' }: YouTubeFacadeProps) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className={className}
        style={{ border: 'none', display: 'block' }}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Assistir vídeo: ${title}`}
      className={`group/video relative block h-full w-full overflow-hidden bg-black ${className}`}
    >
      <img
        src={youtubeThumbnail(videoId, 'hqdefault')}
        alt={title}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-500 group-hover/video:scale-105"
      />
      <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover/video:bg-black/40">
        <span className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-red-600 shadow-lg transition-transform group-hover/video:scale-110">
          <Play className="h-6 w-6 sm:h-7 sm:w-7 fill-white text-white ml-0.5" />
        </span>
      </div>
    </button>
  );
}
