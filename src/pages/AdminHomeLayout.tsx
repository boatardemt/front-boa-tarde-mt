import { useState, useEffect } from 'react';
import { useCategories } from '../lib/store';
import { Save, Settings, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

export interface HomeSectionConfig {
  id: string;
  type: 'single' | 'double';
  category1: string;
  category2?: string;
  customTitle?: string;
}

export interface HomeLayoutConfig {
  sections: HomeSectionConfig[];
}

export default function AdminHomeLayout() {
  const { categories } = useCategories();
  
  const [homeConfig, setHomeConfig] = useState<HomeLayoutConfig>({
    sections: []
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('btmt_home_layout');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.sections) {
          setHomeConfig(parsed);
        } else {
          // Migrate legacy
          const migrated: HomeSectionConfig[] = [];
          if (parsed.section1) {
            migrated.push({ id: '1', type: 'single', category1: parsed.section1 });
          }
          if (parsed.section2) {
            migrated.push({ id: '2', type: 'single', category1: parsed.section2 });
          }
          setHomeConfig({ sections: migrated });
        }
      } catch (e) {}
    }
  }, []);

  const handleSave = () => {
    setIsSaving(true);
    try {
      localStorage.setItem('btmt_home_layout', JSON.stringify(homeConfig));
      toast.success('Configurações da página inicial salvas com sucesso!');
    } catch (e: any) {
      toast.error('Erro ao salvar as configurações.');
    } finally {
      setIsSaving(false);
    }
  };

  const addSection = () => {
    setHomeConfig(prev => ({
      sections: [
        ...prev.sections, 
        { id: Date.now().toString(), type: 'single', category1: '' }
      ]
    }));
  };

  const removeSection = (id: string) => {
    setHomeConfig(prev => ({
      sections: prev.sections.filter(s => s.id !== id)
    }));
  };

  const updateSection = (id: string, updates: Partial<HomeSectionConfig>) => {
    setHomeConfig(prev => ({
      sections: prev.sections.map(s => s.id === id ? { ...s, ...updates } : s)
    }));
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 md:px-6 pb-8">
      <div className="rounded-lg border border-border bg-surface p-6 sm:p-8 shadow-lg">
        <h2 className="text-2xl font-black mb-2 flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" />
          Layout da Página Inicial
        </h2>
        <p className="text-secondary text-sm mb-8">
          Configure as seções de destaques que aparecem na página inicial. Você pode adicionar seções simples (1 categoria) ou mistas (2 categorias juntas).
        </p>

        <div className="flex flex-col gap-8">
          {homeConfig.sections.map((section, index) => (
            <div key={section.id} className="p-5 border border-border rounded-lg bg-background relative group">
              <button 
                onClick={() => removeSection(section.id)}
                className="absolute top-4 right-4 text-secondary hover:text-red-500 transition-colors"
                title="Remover seção"
              >
                <Trash2 className="w-5 h-5" />
              </button>
              
              <h3 className="text-lg font-bold text-heading mb-4 border-b border-border/50 pb-2">Seção {index + 1}</h3>
              
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-heading">Tipo de Seção</label>
                  <select
                    value={section.type}
                    onChange={(e) => updateSection(section.id, { 
                      type: e.target.value as 'single' | 'double',
                      category2: e.target.value === 'single' ? undefined : section.category2 
                    })}
                    className="w-full rounded-md border border-border bg-surface px-4 py-3 focus:border-primary focus:outline-none"
                  >
                    <option value="single">Categoria Única</option>
                    <option value="double">Duas Categorias (Mista)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-heading">Categoria 1</label>
                  <select
                    value={section.category1}
                    onChange={(e) => updateSection(section.id, { category1: e.target.value })}
                    className="w-full rounded-md border border-border bg-surface px-4 py-3 focus:border-primary focus:outline-none"
                  >
                    <option value="">Selecione...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {section.type === 'double' && (
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-bold text-heading">Categoria 2</label>
                    <select
                      value={section.category2 || ''}
                      onChange={(e) => updateSection(section.id, { category2: e.target.value })}
                      className="w-full rounded-md border border-border bg-surface px-4 py-3 focus:border-primary focus:outline-none"
                    >
                      <option value="">Selecione...</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                
                <div className="flex flex-col gap-2 lg:col-span-3">
                  <label className="text-sm font-bold text-heading">Título Customizado (Opcional)</label>
                  <input
                    type="text"
                    value={section.customTitle || ''}
                    onChange={(e) => updateSection(section.id, { customTitle: e.target.value })}
                    placeholder={section.type === 'double' ? 'Ex: Tecnologia & Policial' : 'Deixe em branco para usar o nome da categoria'}
                    className="w-full rounded-md border border-border bg-surface px-4 py-3 focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}

          {homeConfig.sections.length === 0 && (
            <div className="text-center p-8 bg-surface-container-low border border-dashed border-border rounded-lg text-secondary">
              Nenhuma customização configurada. A Home usará o layout padrão.
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-4 mt-2">
            <button
              onClick={addSection}
              className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-md border border-border bg-surface py-3 px-6 font-medium text-heading transition-all hover:bg-surface-container-high active:scale-95"
            >
              <Plus className="w-5 h-5" />
              Adicionar Seção
            </button>

            <button
              onClick={handleSave}
              disabled={isSaving}
              className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-md bg-primary py-3 px-6 font-bold text-white transition-all hover:bg-primary-light active:scale-95 disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {isSaving ? 'Salvando...' : 'Salvar Layout'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
