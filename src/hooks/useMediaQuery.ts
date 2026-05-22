import { useState, useEffect } from 'react';

type Breakpoint = 'mobile' | 'tablet' | 'desktop';

// matchMedia evaluation does not force a layout reflow, unlike reading
// window.innerWidth on every resize event.
function getBreakpoint(): Breakpoint {
  if (typeof window === 'undefined') return 'desktop';
  if (window.matchMedia('(max-width: 767px)').matches) return 'mobile';
  if (window.matchMedia('(max-width: 1023px)').matches) return 'tablet';
  return 'desktop';
}

export function useMediaQuery(): Breakpoint {
  const [breakpoint, setBreakpoint] = useState<Breakpoint>(getBreakpoint);

  useEffect(() => {
    const mobileMq = window.matchMedia('(max-width: 767px)');
    const tabletMq = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
    const update = () => setBreakpoint(getBreakpoint());

    update();
    mobileMq.addEventListener('change', update);
    tabletMq.addEventListener('change', update);
    return () => {
      mobileMq.removeEventListener('change', update);
      tabletMq.removeEventListener('change', update);
    };
  }, []);

  return breakpoint;
}

export function useIsMobile() {
  const bp = useMediaQuery();
  return bp === 'mobile';
}

export function useIsTablet() {
  const bp = useMediaQuery();
  return bp === 'tablet';
}

export function useIsDesktop() {
  const bp = useMediaQuery();
  return bp === 'desktop';
}
