import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

interface ImgWithSkeletonProps extends ImgHTMLAttributes<HTMLImageElement> {
  containerClassName?: string;
}

// Drop-in <img> replacement: shows the site's standard skeleton (same
// bg-[#e8e8e8] + animate-pulse used by the page-level loading state) until
// the image actually loads, then cross-fades it in. Pure CSS transition
// driven by the native onLoad event — no extra requests, no layout shift
// (the wrapper fills its container exactly like the <img> would), so LCP/CLS
// are unaffected. Falls back to a neutral placeholder instead of the
// browser's broken-image icon on error.
export default function ImgWithSkeleton({
  className = '',
  containerClassName = '',
  onLoad,
  onError,
  src,
  alt,
  ...rest
}: ImgWithSkeletonProps) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement>(null);

  // Swapping src (e.g. gallery thumbnail click) should replay the
  // skeleton/fade-in instead of freezing on the previous image's state —
  // *unless* the browser already has this exact image decoded (bfcache /
  // back-forward navigation to a page you've visited before, or a cached
  // image that finishes loading before this effect runs). In that race,
  // the native `load` event has already fired or never will again, so
  // blindly resetting to 'loading' here leaves the skeleton stuck forever.
  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setState('loaded');
    } else {
      setState('loading');
    }
  }, [src]);

  if (state === 'error') {
    return (
      <div className={`flex h-full w-full items-center justify-center bg-[#e8e8e8] text-secondary ${containerClassName}`}>
        <span className="text-[13px] font-medium">Imagem indisponível</span>
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full overflow-hidden ${containerClassName}`}>
      {state === 'loading' && <div className="absolute inset-0 motion-safe:animate-pulse bg-[#e8e8e8]" />}
      {/* Opacity fade lives on this wrapper, not the <img>, so a caller's own
          hover/scale transition classes on the <img> (transition-transform)
          never collide with this component's transition-opacity — Tailwind
          utilities that both set `transition-property` on the same element
          would otherwise fight for it. */}
      <div className={`h-full w-full transition-opacity duration-300 ease-out ${state === 'loaded' ? 'opacity-100' : 'opacity-0'}`}>
        <img
          {...rest}
          ref={imgRef}
          src={src}
          alt={alt}
          className={`outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 ${className}`}
          onLoad={e => { setState('loaded'); onLoad?.(e); }}
          onError={e => { setState('error'); onError?.(e); }}
        />
      </div>
    </div>
  );
}
