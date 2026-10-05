import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCategories } from '../lib/store';
import { Save, Settings, Plus, Trash2, Radio, GripVertical, Eye, EyeOff, Youtube, Instagram, ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadImage } from '../lib/uploadImage';
import ElectionLayoutPanel from '../components/admin/ElectionLayoutPanel';

interface PodcastConfig {
  channelId: string;
  instagramPostUrl: string;
  instagramImageUrl: string;
  instagramCaption: string;
  instagramUsername: string;
  instagramProfileImage: string;
}

export interface HomeSectionConfig {
  id: string;
  type: 'single' | 'double' | 'crime' | 'sales';
  category1: string;
  category2?: string;
  customTitle?: string;
}

export interface HomeLayoutConfig {
  sections: HomeSectionConfig[];
}

interface LiveConfig {
  isLive: boolean;
  url: string;
  title: string;
}

interface WidgetConfig {
  id: 'clima' | 'mais-lidas' | 'newsletter' | 'futebol' | 'banner';
  enabled: boolean;
  label: string;
  competitionCode?: string;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: 'clima', enabled: true, label: 'Clima · Cuiabá' },
  { id: 'mais-lidas', enabled: true, label: '🔥 Mais Lidas' },
  { id: 'newsletter', enabled: true, label: 'Newsletter' },
  { id: 'futebol', enabled: false, label: '⚽ Futebol', competitionCode: 'bra.1' },
  { id: 'banner', enabled: true, label: 'Anúncio (Banner)' },
];

const FOOTBALL_COMPETITIONS = [
  { code: 'bra.1', label: '🇧🇷 Campeonato Brasileiro Série A' },
  { code: 'fifa.world', label: '🌍 Copa do Mundo FIFA' },
  { code: 'eng.1', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League' },
  { code: 'uefa.champions', label: '⭐ Champions League' },
  { code: 'esp.1', label: '🇪🇸 La Liga' },
  { code: 'ger.1', label: '🇩🇪 Bundesliga' },
  { code: 'ita.1', label: '🇮🇹 Serie A (Italiana)' },
];

const EMPTY_PODCAST: PodcastConfig = {
  channelId: '',
  instagramPostUrl: '',
  instagramImageUrl: '',
  instagramCaption: '',
  instagramUsername: '',
  instagramProfileImage: '',
};

function LogoPanel() {
  const queryClient = useQueryClient();
  const [logoDesktop, setLogoDesktop] = useState('');
  const [logoMobile, setLogoMobile] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/config')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const d = data?.data ?? data;
        if (d?.logoDesktop) setLogoDesktop(d.logoDesktop);
        else if (d?.siteLogo) setLogoDesktop(d.siteLogo);
        if (d?.logoMobile) setLogoMobile(d.logoMobile);
        else if (d?.logoMobile === undefined && d?.siteLogo) setLogoMobile(d.siteLogo);
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ logoDesktop, logoMobile, siteLogo: logoDesktop }),
      });
      if (!res.ok) throw new Error('save failed');
      queryClient.invalidateQueries({ queryKey: ['config'] });
      toast.success('Logos salvas!');
    } catch {
      toast.error('Erro ao salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-surface p-4 md:p-6 shadow-sm">
      <h2 className="text-xl font-black mb-1 flex items-center gap-2">
        <ImageIcon className="w-5 h-5 text-primary" />
        Logos do Site
      </h2>
      <p className="text-secondary text-sm mb-6">Faça upload das logos exibidas na barra de navegação.</p>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Desktop logo */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-bold text-[#313131]">Logo Desktop</label>
          <div className="flex items-center gap-3">
            {logoDesktop && (
              <img src={logoDesktop} alt="logo desktop" className="w-14 h-14 rounded object-contain border border-border shrink-0 bg-background" />
            )}
            <label className="cursor-pointer flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2.5 text-sm text-secondary hover:border-primary transition-all">
              <ImageIcon className="w-4 h-4" />
              {logoDesktop ? 'Trocar logo' : 'Enviar logo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const url = await uploadImage(file);
                    setLogoDesktop(url);
                  } catch {
                    toast.error('Erro ao fazer upload da logo desktop');
                  }
                }}
              />
            </label>
            {logoDesktop && (
              <button onClick={() => setLogoDesktop('')} className="text-xs text-secondary hover:text-red-500 transition-colors">Remover</button>
            )}
          </div>
          <p className="text-[11px] text-secondary">Exibida na navbar em telas maiores (≥768px).</p>
        </div>

        {/* Mobile logo */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-bold text-[#313131]">Logo Mobile</label>
          <div className="flex items-center gap-3">
            {logoMobile && (
              <img src={logoMobile} alt="logo mobile" className="h-12 w-auto max-w-[160px] rounded object-contain border border-border shrink-0 bg-background" />
            )}
            <label className="cursor-pointer flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2.5 text-sm text-secondary hover:border-primary transition-all">
              <ImageIcon className="w-4 h-4" />
              {logoMobile ? 'Trocar logo' : 'Enviar logo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const url = await uploadImage(file);
                    setLogoMobile(url);
                  } catch {
                    toast.error('Erro ao fazer upload da logo mobile');
                  }
                }}
              />
            </label>
            {logoMobile && (
              <button onClick={() => setLogoMobile('')} className="text-xs text-secondary hover:text-red-500 transition-colors">Remover</button>
            )}
          </div>
          <p className="text-[11px] text-secondary">Exibida centralizada na navbar em telas menores (&lt;768px).</p>
        </div>
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="mt-6 flex items-center gap-2 rounded-md bg-primary py-3 px-6 font-bold text-sm text-white hover:bg-primary-light transition-all disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        {saving ? 'Salvando...' : 'Salvar Logos'}
      </button>
    </div>
  );
}

function PodcastPanel() {
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<PodcastConfig>(EMPTY_PODCAST);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/config')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          const d = data.data ?? data;
          setConfig({
            ...EMPTY_PODCAST,
            ...d,
            instagramUsername: d.instagramHandle || d.instagramUsername || '',
          });
        }
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...config, instagramHandle: config.instagramUsername }),
      });
      if (!res.ok) throw new Error('save failed');
      queryClient.invalidateQueries({ queryKey: ['config'] });
      toast.success('Podcast/Instagram salvos!');
    } catch {
      toast.error('Erro ao salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-surface p-4 md:p-6 shadow-sm">
      <h2 className="text-xl font-black mb-1 flex items-center gap-2">
        <Youtube className="w-5 h-5 text-red-600" />
        Podcast & Instagram
      </h2>
      <p className="text-secondary text-sm mb-6">Configure a seção de último episódio e post do Instagram.</p>

      <div className="flex flex-col gap-6">
        {/* YouTube */}
        <div className="flex flex-col gap-3 pb-6 border-b border-border">
          <div className="flex items-center gap-2">
            <Youtube className="w-4 h-4 text-red-600" />
            <span className="text-sm font-black uppercase tracking-widest">YouTube</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-[#313131]">Channel ID</label>
            <input
              type="text"
              value={config.channelId}
              onChange={e => setConfig(p => ({ ...p, channelId: e.target.value }))}
              placeholder="Ex: UCxxxxxxxxxxxxxxxxxxxxxx"
              className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none transition-all font-mono"
            />
            <p className="text-[11px] text-secondary">
              Para encontrar: abra o canal no YouTube → clique com botão direito na página → "Ver código-fonte" → busque "channel_id" ou acesse{' '}
              <span className="font-mono bg-[#f0f0f0] px-1 rounded">youtube.com/@seucanal/about</span> e veja a URL.
            </p>
          </div>
        </div>

        {/* Instagram */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Instagram className="w-4 h-4 text-pink-500" />
            <span className="text-sm font-black uppercase tracking-widest">Instagram</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-[#313131]">@ do perfil</label>
              <input
                type="text"
                value={config.instagramUsername}
                onChange={e => setConfig(p => ({ ...p, instagramUsername: e.target.value }))}
                placeholder="boatardemt"
                className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none transition-all"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-[#313131]">Foto do perfil</label>
              <div className="flex items-center gap-3">
                {config.instagramProfileImage && (
                  <img src={config.instagramProfileImage} alt="perfil" className="w-12 h-12 rounded-full object-cover border border-border shrink-0" />
                )}
                <label className="cursor-pointer flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2.5 text-sm text-secondary hover:border-primary transition-all">
                  <Instagram className="w-4 h-4" />
                  {config.instagramProfileImage ? 'Trocar foto' : 'Enviar foto'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const url = await uploadImage(file);
                        setConfig(p => ({ ...p, instagramProfileImage: url }));
                      } catch {
                        toast.error('Erro ao fazer upload da foto');
                      }
                    }}
                  />
                </label>
                {config.instagramProfileImage && (
                  <button onClick={() => setConfig(p => ({ ...p, instagramProfileImage: '' }))} className="text-xs text-secondary hover:text-red-500 transition-colors">Remover</button>
                )}
              </div>
              <p className="text-[11px] text-secondary">Salva no servidor junto com o restante da configuração</p>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-[#313131]">URL do post</label>
              <input
                type="url"
                value={config.instagramPostUrl}
                onChange={e => setConfig(p => ({ ...p, instagramPostUrl: e.target.value }))}
                placeholder="https://www.instagram.com/p/..."
                className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none transition-all"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-[#313131]">Imagem do post</label>
              <div className="flex flex-col gap-2">
                {config.instagramImageUrl && (
                  <img src={config.instagramImageUrl} alt="post" className="w-full max-h-48 rounded-lg object-cover border border-border" />
                )}
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2.5 text-sm text-secondary hover:border-primary transition-all">
                    <Instagram className="w-4 h-4" />
                    {config.instagramImageUrl ? 'Trocar imagem' : 'Enviar imagem'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const url = await uploadImage(file);
                          setConfig(p => ({ ...p, instagramImageUrl: url }));
                        } catch {
                          toast.error('Erro ao fazer upload da imagem');
                        }
                      }}
                    />
                  </label>
                  {config.instagramImageUrl && (
                    <button onClick={() => setConfig(p => ({ ...p, instagramImageUrl: '' }))} className="text-xs text-secondary hover:text-red-500 transition-colors">Remover</button>
                  )}
                </div>
                <p className="text-[11px] text-secondary">Salva no servidor junto com o restante da configuração</p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-[#313131]">Legenda</label>
              <textarea
                value={config.instagramCaption}
                onChange={e => setConfig(p => ({ ...p, instagramCaption: e.target.value }))}
                placeholder="Texto da legenda do post..."
                rows={3}
                className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none transition-all resize-none"
              />
            </div>
          </div>
        </div>

        <button
          onClick={save}
          disabled={saving}
          className="flex items-center gap-2 rounded-md bg-primary py-3 px-6 font-bold text-sm text-white hover:bg-primary-light transition-all w-fit disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

async function liveApi(action: 'activate' | 'deactivate', body?: { url: string; title: string }) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api/admin/live/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
}

function LivePanel() {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);

  const { data: live } = useQuery<LiveConfig>({
    queryKey: ['live-status'],
    queryFn: async () => {
      const res = await fetch('/api/live');
      if (!res.ok) return { isLive: false, url: '', title: '' };
      return res.json();
    },
    staleTime: 10000,
  });

  useEffect(() => {
    if (live) {
      setUrl(live.url || '');
      setTitle(live.title || '');
    }
  }, [live]);

  const activate = async () => {
    if (!url) { toast.error('Informe a URL do YouTube.'); return; }
    setLoading(true);
    try {
      await liveApi('activate', { url, title });
      queryClient.invalidateQueries({ queryKey: ['live-status'] });
      toast.success('Live ativada para todos os usuários!');
    } catch (e: any) {
      toast.error('Erro ao ativar: ' + e.message);
    } finally { setLoading(false); }
  };

  const deactivate = async () => {
    setLoading(true);
    try {
      await liveApi('deactivate');
      queryClient.invalidateQueries({ queryKey: ['live-status'] });
      toast.success('Live encerrada.');
    } catch (e: any) {
      toast.error('Erro ao encerrar: ' + e.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="rounded-lg border border-border bg-surface p-4 md:p-6 shadow-sm">
      <h2 className="text-xl font-black mb-1 flex items-center gap-2">
        <Radio className="w-5 h-5 text-red-600" />
        Transmissão ao Vivo
      </h2>
      <p className="text-secondary text-sm mb-1">Configure o banner de live que aparece no topo do site para todos os usuários.</p>
      {live?.isLive && (
        <div className="mb-4 flex items-center gap-2 rounded-md bg-red-50 border border-red-200 px-3 py-2">
          <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
          <span className="text-sm font-bold text-red-700">Live ativa agora</span>
        </div>
      )}

      <div className="flex flex-col gap-4 mt-4">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-bold text-[#313131]">URL do YouTube</label>
          <input
            type="url"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... ou youtu.be/..."
            className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none transition-all"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-bold text-[#313131]">Título da transmissão</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Ex: Cobertura ao vivo das eleições"
            className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none transition-all"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mt-2">
          <button
            onClick={activate}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 rounded-md py-3 px-4 font-bold text-sm transition-all bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
          >
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            {loading ? 'Aguarde...' : 'Ativar Live'}
          </button>
          <button
            onClick={deactivate}
            disabled={loading || !live?.isLive}
            className="flex-1 flex items-center justify-center gap-2 rounded-md py-3 px-4 font-bold text-sm transition-all bg-[#313131] text-white hover:bg-black disabled:opacity-40"
          >
            Encerrar Live
          </button>
        </div>
      </div>
    </div>
  );
}

function WidgetsPanel() {
  const queryClient = useQueryClient();
  const [widgets, setWidgets] = useState<WidgetConfig[]>(DEFAULT_WIDGETS);
  const [dragging, setDragging] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/config')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const raw = data?.widgetsConfig ?? data?.data?.widgetsConfig;
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
              const merged = DEFAULT_WIDGETS.map(def => {
                const saved = parsed.find((s: any) => s.id === def.id);
                return saved ? { ...def, ...saved } : def;
              });
              // Add any saved widgets not in DEFAULT (unlikely but safe)
              parsed.forEach((s: any) => {
                if (!merged.find(m => m.id === s.id)) {
                  merged.push({ ...s, label: s.label || s.id });
                }
              });
              setWidgets(merged);
            }
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const toSave = widgets.map(({ id, enabled, competitionCode }) => ({
        id, enabled, ...(competitionCode ? { competitionCode } : {}),
      }));
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ widgetsConfig: JSON.stringify(toSave) }),
      });
      if (!res.ok) throw new Error('save failed');
      queryClient.invalidateQueries({ queryKey: ['config'] });
      toast.success('Widgets salvos!');
    } catch {
      toast.error('Erro ao salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (id: string) => {
    setWidgets(prev => prev.map(w => w.id === id ? { ...w, enabled: !w.enabled } : w));
  };

  const setCompetition = (id: string, code: string) => {
    setWidgets(prev => prev.map(w => w.id === id ? { ...w, competitionCode: code } : w));
  };

  const onDragStart = (i: number) => setDragging(i);
  const onDragOver = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    if (dragging === null || dragging === i) return;
    setWidgets(prev => {
      const next = [...prev];
      const [item] = next.splice(dragging, 1);
      next.splice(i, 0, item);
      return next;
    });
    setDragging(i);
  };
  const onDragEnd = () => setDragging(null);

  return (
    <div className="rounded-lg border border-border bg-surface p-4 md:p-6 shadow-sm">
      <h2 className="text-xl font-black mb-1 flex items-center gap-2">
        <Settings className="w-5 h-5 text-primary" />
        Widgets da Barra Lateral
      </h2>
      <p className="text-secondary text-sm mb-6">Ative, desative e reordene os widgets da coluna direita (desktop).</p>

      <div className="flex flex-col gap-2 mb-6">
        {widgets.map((w, i) => (
          <div
            key={w.id}
            draggable
            onDragStart={() => onDragStart(i)}
            onDragOver={e => onDragOver(e, i)}
            onDragEnd={onDragEnd}
            className={`flex flex-col gap-2 rounded-lg border p-3 cursor-grab transition-all ${
              dragging === i ? 'opacity-50 border-primary' : 'border-border bg-background hover:border-border/80'
            }`}
          >
            <div className="flex items-center gap-3">
              <GripVertical className="w-4 h-4 text-secondary shrink-0" />
              <span className="flex-1 text-sm font-semibold text-[#313131]">{w.label}</span>
              <button
                onClick={() => toggle(w.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all ${
                  w.enabled
                    ? 'bg-primary/10 text-primary hover:bg-primary/20'
                    : 'bg-[#f0f0f0] text-secondary hover:bg-[#e8e8e8]'
                }`}
              >
                {w.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {w.enabled ? 'Visível' : 'Oculto'}
              </button>
            </div>
            {w.id === 'futebol' && w.enabled && (
              <select
                value={w.competitionCode || 'bra.1'}
                onChange={e => setCompetition(w.id, e.target.value)}
                className="ml-7 text-xs rounded-md border border-border bg-background px-2 py-1.5 focus:border-primary focus:outline-none"
              >
                {FOOTBALL_COMPETITIONS.map(c => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="flex items-center gap-2 rounded-md bg-primary py-3 px-6 font-bold text-sm text-white hover:bg-primary-light transition-all disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        {saving ? 'Salvando...' : 'Salvar Widgets'}
      </button>
    </div>
  );
}

export default function AdminHomeLayout() {
  const { categories } = useCategories();

  const [homeConfig, setHomeConfig] = useState<HomeLayoutConfig>({ sections: [] });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetch('/api/config')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const raw = data?.homeLayout ?? data?.data?.homeLayout;
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (parsed.sections) setHomeConfig(parsed);
        } catch {}
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ homeLayout: JSON.stringify(homeConfig) }),
      });
      if (!res.ok) throw new Error('save failed');
      toast.success('Layout salvo!');
    } catch {
      toast.error('Erro ao salvar. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const addSection = () => {
    setHomeConfig(prev => ({
      sections: [...prev.sections, { id: Date.now().toString(), type: 'single', category1: '' }],
    }));
  };

  const removeSection = (id: string) => {
    setHomeConfig(prev => ({ sections: prev.sections.filter(s => s.id !== id) }));
  };

  const updateSection = (id: string, updates: Partial<HomeSectionConfig>) => {
    setHomeConfig(prev => ({
      sections: prev.sections.map(s => s.id === id ? { ...s, ...updates } : s),
    }));
  };

  const moveSection = (index: number, dir: 'up' | 'down') => {
    setHomeConfig(prev => {
      const arr = [...prev.sections];
      const target = index + (dir === 'up' ? -1 : 1);
      if (target < 0 || target >= arr.length) return prev;
      [arr[index], arr[target]] = [arr[target], arr[index]];
      return { ...prev, sections: arr };
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 md:px-6 pb-8 flex flex-col gap-8">
      {/* Logos Panel */}
      <LogoPanel />

      {/* Podcast & Instagram Panel */}
      <PodcastPanel />

      {/* Live Panel */}
      <LivePanel />

      {/* Widgets Panel */}
      <WidgetsPanel />

      <ElectionLayoutPanel />

      {/* Layout Sections Panel */}
      <div className="rounded-lg border border-border bg-surface p-4 md:p-6 shadow-sm">
        <h2 className="text-xl font-black mb-1 flex items-center gap-2">
          <Settings className="w-5 h-5 text-primary" />
          Layout da Página Inicial
        </h2>
        <p className="text-secondary text-sm mb-6">
          Configure as seções de destaques que aparecem na página inicial.
        </p>

        <div className="flex flex-col gap-6">
          {homeConfig.sections.map((section, index) => (
            <div key={section.id} className="p-5 border border-border rounded-lg bg-background relative">
              {/* Reorder + remove buttons */}
              <div className="absolute top-4 right-4 flex items-center gap-1">
                <button
                  onClick={() => moveSection(index, 'up')}
                  disabled={index === 0}
                  className="p-1 rounded text-secondary hover:text-primary disabled:opacity-30 transition-colors"
                  title="Mover para cima"
                >
                  ↑
                </button>
                <button
                  onClick={() => moveSection(index, 'down')}
                  disabled={index === homeConfig.sections.length - 1}
                  className="p-1 rounded text-secondary hover:text-primary disabled:opacity-30 transition-colors"
                  title="Mover para baixo"
                >
                  ↓
                </button>
                <button
                  onClick={() => removeSection(section.id)}
                  className="p-1 text-secondary hover:text-red-500 transition-colors ml-1"
                  title="Remover seção"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <h3 className="text-sm font-black uppercase tracking-widest text-[#313131] mb-4 border-b border-border/50 pb-2">
                Seção {index + 1}
              </h3>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-[#313131]">Tipo</label>
                  <select
                    value={section.type}
                    onChange={e => updateSection(section.id, {
                      type: e.target.value as HomeSectionConfig['type'],
                      category2: e.target.value === 'single' || e.target.value === 'crime' || e.target.value === 'sales' ? undefined : section.category2,
                    })}
                    className="w-full rounded-md border border-border bg-surface px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  >
                    <option value="single">Categoria Única</option>
                    <option value="double">Duas Categorias</option>
                    <option value="crime">🔴 Policial (Dark)</option>
                    <option value="sales">🛒 Anúncios (Vendas)</option>
                  </select>
                </div>

                {section.type !== 'sales' && (
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-bold text-[#313131]">Categoria 1</label>
                    <select
                      value={section.category1}
                      onChange={e => updateSection(section.id, { category1: e.target.value })}
                      className="w-full rounded-md border border-border bg-surface px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="">Selecione...</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.slug}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {section.type === 'double' && (
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-bold text-[#313131]">Categoria 2</label>
                    <select
                      value={section.category2 || ''}
                      onChange={e => updateSection(section.id, { category2: e.target.value })}
                      className="w-full rounded-md border border-border bg-surface px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="">Selecione...</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.slug}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={`flex flex-col gap-2 ${section.type !== 'double' && section.type !== 'sales' ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                  <label className="text-sm font-bold text-[#313131]">Título Customizado (Opcional)</label>
                  <input
                    type="text"
                    value={section.customTitle || ''}
                    onChange={e => updateSection(section.id, { customTitle: e.target.value })}
                    placeholder={section.type === 'sales' ? 'Ex: Anúncios, Classificados...' : 'Deixe em branco para usar o nome da categoria'}
                    className="w-full rounded-md border border-border bg-surface px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}

          {homeConfig.sections.length === 0 && (
            <div className="text-center p-8 bg-background border border-dashed border-border rounded-lg text-secondary text-sm">
              Nenhuma seção configurada. A Home usará o layout padrão.
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={addSection}
              className="flex items-center justify-center gap-2 rounded-md border border-border bg-surface py-3 px-6 text-sm font-medium text-[#313131] hover:bg-[#f5f5f5] transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Adicionar Seção
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex-1 flex items-center justify-center gap-2 rounded-md bg-primary py-3 px-6 text-sm font-bold text-white hover:bg-primary-light transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Salvando...' : 'Salvar Layout'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

