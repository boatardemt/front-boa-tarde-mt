import ClimaWidget from './widgets/ClimaWidget';
import MaisLidasWidget from './widgets/MaisLidasWidget';
import NewsletterWidget from './widgets/NewsletterWidget';
import { useConfig } from '../lib/configService';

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

export default function RightSidebar() {
  const { data: rawConfig } = useConfig();

  const widgets: WidgetConfig[] = (() => {
    const raw = rawConfig?.widgetsConfig;
    if (!raw) return DEFAULT_WIDGETS;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
    return DEFAULT_WIDGETS;
  })();

  const active = widgets.filter(w => w.enabled);
  if (active.length === 0) return null;

  return (
    <aside className="sticky top-24 hidden h-fit w-56 shrink-0 xl:flex flex-col gap-6 pl-4">
      {active.map(w => {
        const Widget = WIDGET_MAP[w.id];
        return Widget ? <Widget key={w.id} /> : null;
      })}
    </aside>
  );
}
