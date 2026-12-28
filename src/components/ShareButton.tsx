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

  async function handleShare(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (navigator.share) {
      try {
        await navigator.share({ title, text: excerpt, url: shareUrl });
        return;
      } catch (error) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      window.prompt('Copie o link para compartilhar', shareUrl);
    }
  }

  const iconCls = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  // Cross-fades Share2 -> Check instead of hard-swapping: both icons stay in
  // the DOM (one absolute), opacity/scale/blur transition between them. No
  // motion library in this project, so this is plain CSS.
  const iconSwap = (
    <span className={`relative inline-flex shrink-0 ${iconCls}`}>
      <Share2
        className={`${iconCls} absolute inset-0 transition-[opacity,transform,filter] duration-300 [transition-timing-function:cubic-bezier(0.2,0,0,1)] ${
          done ? 'opacity-0 scale-[0.25] blur-sm' : 'opacity-100 scale-100 blur-none'
        }`}
      />
      <Check
        className={`${iconCls} absolute inset-0 transition-[opacity,transform,filter] duration-300 [transition-timing-function:cubic-bezier(0.2,0,0,1)] ${
          done ? 'opacity-100 scale-100 blur-none' : 'opacity-0 scale-[0.25] blur-sm'
        }`}
      />
    </span>
  );

  // Stable, always-mounted live region: updating its text (rather than
  // mounting/unmounting an alert) is what makes repeated "copied" announcements
  // reliable across screen readers — the copy-success feedback is otherwise
  // purely visual (icon swap + label change).
  const liveRegion = (
    <span role="status" aria-live="polite" className="sr-only">
      {done ? 'Link copiado para a área de transferência' : ''}
    </span>
  );

  if (showLabel) {
    return (
      <button
        onClick={handleShare}
        aria-label="Compartilhar"
        className={`flex items-center gap-2 min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors duration-200 active:scale-[0.96] ${
          done
            ? 'border-success bg-success text-white'
            : 'border-border text-secondary hover:border-primary hover:text-primary'
        } ${className}`}
      >
        {iconSwap}
        {done ? 'Copiado' : 'Compartilhar'}
        {liveRegion}
      </button>
    );
  }

  const circleCls = 'h-11 w-11';

  return (
    <button
      onClick={handleShare}
      aria-label="Compartilhar"
      className={`flex items-center justify-center rounded-full border transition-colors duration-200 active:scale-[0.96] ${circleCls} ${
        done
          ? 'border-success bg-success text-white'
          : 'border-border bg-white/90 text-[#313131] hover:border-primary hover:text-primary'
      } ${className}`}
    >
      {iconSwap}
      {liveRegion}
    </button>
  );
}
