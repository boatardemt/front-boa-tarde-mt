import { useState, useEffect } from 'react';
import ClimaWidget from './widgets/ClimaWidget';
import MaisLidasWidget from './widgets/MaisLidasWidget';
import NewsletterWidget from './widgets/NewsletterWidget';

interface WidgetConfig {
  id: 'clima' | 'mais-lidas' | 'newsletter';
  enabled: boolean;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: 'clima', enabled: true },
  { id: 'mais-lidas', enabled: true },
  { id: 'newsletter', enabled: true },
];

const WIDGET_MAP = {
  'clima': ClimaWidget,
  'mais-lidas': MaisLidasWidget,
  'newsletter': NewsletterWidget,
};

function loadWidgetConfig(): WidgetConfig[] {
  try {
    const raw = localStorage.getItem('btmt_widgets_config');
    if (!raw) return DEFAULT_WIDGETS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return DEFAULT_WIDGETS;
}

export default function RightSidebar() {
  const [widgets, setWidgets] = useState<WidgetConfig[]>(loadWidgetConfig);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === 'btmt_widgets_config') setWidgets(loadWidgetConfig());
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const active = widgets.filter(w => w.enabled);
  if (active.length === 0) return null;

  return (
    <aside className="sticky top-24 hidden h-fit w-52 shrink-0 xl:flex flex-col gap-3 pl-4">
      {active.map(w => {
        const Widget = WIDGET_MAP[w.id];
        return Widget ? <Widget key={w.id} /> : null;
      })}
    </aside>
  );
}
