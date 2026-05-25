import ClimaWidget from './widgets/ClimaWidget';
import BannerSlot from './BannerSlot';
import MaisLidasWidget from './widgets/MaisLidasWidget';
import NewsletterWidget from './widgets/NewsletterWidget';
import FootballWidget from './widgets/FootballWidget';
import { useConfig } from '../lib/configService';

interface WidgetConfig {
  id: 'clima' | 'mais-lidas' | 'newsletter' | 'futebol' | 'banner';
  enabled: boolean;
  competitionCode?: string;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: 'clima', enabled: true },
  { id: 'mais-lidas', enabled: true },
  { id: 'newsletter', enabled: true },
  { id: 'banner', enabled: true },
];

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

  return (
    <aside className="sticky top-24 hidden w-52 shrink-0 lg:flex flex-col gap-6 pl-4 max-h-[calc(100vh-6rem)] overflow-y-auto [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:rounded [&::-webkit-scrollbar-track]:bg-border/30 [&::-webkit-scrollbar-thumb]:rounded [&::-webkit-scrollbar-thumb]:bg-border hover:[&::-webkit-scrollbar-thumb]:bg-secondary/50">
      {active.map(w => {
        if (w.id === 'clima') return <ClimaWidget key={w.id} />;
        if (w.id === 'mais-lidas') return <MaisLidasWidget key={w.id} />;
        if (w.id === 'newsletter') return <NewsletterWidget key={w.id} />;
        if (w.id === 'futebol') return <FootballWidget key={w.id} competitionCode={w.competitionCode} />;
        if (w.id === 'banner') return <BannerSlot key={w.id} position="sidebar" />;
        return null;
      })}
    </aside>
  );
}
