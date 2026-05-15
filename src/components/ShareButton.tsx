import { useState } from 'react';
import { Share2, Check } from 'lucide-react';

const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

interface Props {
  slug?: string;
  url?: string;
  title: string;
  excerpt?: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export default function ShareButton({
  slug,
  url,
  title,
  excerpt,
  showLabel = false,
  size = 'md',
  className = '',
}: Props) {
  const [done, setDone] = useState(false);
  const shareUrl = url ?? `${SITE_URL}/article/${slug}`;

  function handleShare(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const copy = () => {
      navigator.clipboard.writeText(shareUrl);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    };
    if (navigator.share) {
      navigator.share({ title, text: excerpt, url: shareUrl }).catch(copy);
    } else {
      copy();
    }
  }

  const iconCls = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  if (showLabel) {
    return (
      <button
        onClick={handleShare}
        aria-label="Compartilhar"
        className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all duration-200 ${
          done
            ? 'border-green-500 bg-green-500 text-white'
            : 'border-border text-secondary hover:border-primary hover:text-primary'
        } ${className}`}
      >
        {done ? <Check className={iconCls} /> : <Share2 className={iconCls} />}
        {done ? 'Copiado!' : 'Compartilhar'}
      </button>
    );
  }

  const circleCls =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';

  return (
    <button
      onClick={handleShare}
      aria-label="Compartilhar"
      className={`flex items-center justify-center rounded-full border transition-all duration-200 ${circleCls} ${
        done
          ? 'border-green-500 bg-green-500 text-white'
          : 'border-border bg-white/90 text-[#313131] hover:border-primary hover:text-primary'
      } ${className}`}
    >
      {done ? <Check className={iconCls} /> : <Share2 className={iconCls} />}
    </button>
  );
}
