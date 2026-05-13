import * as Icons from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useCategories } from '../lib/store';
import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';

interface LiveConfig {
  isLive: boolean;
  url: string;
  title: string;
}

function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1);
    if (u.pathname.includes('/live/')) return u.pathname.split('/live/')[1]?.split('?')[0];
    return u.searchParams.get('v');
  } catch {
    return null;
  }
}

function LivePreview() {
  const [config, setConfig] = useState<LiveConfig | null>(null);

  useEffect(() => {
    function load() {
      try {
        const raw = localStorage.getItem('btmt_live_config');
        if (raw) setConfig(JSON.parse(raw));
      } catch {}
    }
    load();
    window.addEventListener('btmt_live_changed', load);
    return () => window.removeEventListener('btmt_live_changed', load);
  }, []);

  if (!config?.isLive || !config.url) return null;

  const videoId = extractYouTubeId(config.url);
  if (!videoId) return null;

  return (
    <div className="pt-4 border-t border-border">
      <p className="text-[10px] font-black uppercase tracking-widest text-red-600 mb-2 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse inline-block" />
        Ao Vivo
      </p>
      <a
        href={config.url}
        target="_blank"
        rel="noopener noreferrer"
        className="block relative rounded-lg overflow-hidden group"
      >
        <img
          src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`}
          alt={config.title || 'Live'}
          className="w-full aspect-video object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/50 transition-colors">
          <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center shadow-lg">
            <Play className="w-4 h-4 text-white fill-white" />
          </div>
        </div>
        {config.title && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
            <p className="text-white text-[10px] font-semibold line-clamp-2 leading-tight">{config.title}</p>
          </div>
        )}
      </a>
    </div>
  );
}

export default function Sidebar() {
  const { categories } = useCategories();

  return (
    <aside className="sticky top-24 hidden h-fit w-52 shrink-0 lg:flex flex-col gap-4 pr-4">
      <div>
        <h2 className="text-sm font-black uppercase tracking-widest text-[#313131]">Conteúdos</h2>
        <p className="text-xs text-secondary">Explorar categorias</p>
      </div>
      <nav className="flex flex-col gap-0.5">
        {categories
          .filter(c => c.showInSidebar)
          .sort((a, b) => a.order - b.order)
          .map((cat) => {
            const formattedIcon = (cat.icon || '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
            const Icon = (Icons as any)[formattedIcon] || Icons.LayoutGrid;
            return (
              <NavLink
                key={cat.id}
                to={`/category/${cat.slug}`}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all hover:bg-[#f0f0f0] active:scale-95 ${
                    isActive ? 'bg-primary/10 text-primary font-semibold' : 'text-secondary'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{cat.name}</span>
              </NavLink>
            );
          })}
      </nav>
      <LivePreview />
    </aside>
  );
}
