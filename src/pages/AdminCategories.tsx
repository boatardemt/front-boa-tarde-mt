import { useState, useMemo, useRef } from 'react';
import { Category } from '../types';
import { useCategories } from '../lib/store';
import { Edit2, Trash2, Plus, Save, X, Search } from 'lucide-react';
import * as Icons from 'lucide-react';
import { createCategory, updateCategory, deleteCategory } from '../services/categoryService';
import toast from 'react-hot-toast';

const ALL_ICON_NAMES = Object.keys(Icons)
  .filter(key => /^[A-Z]/.test(key) && !key.endsWith('Icon') && !!(Icons as any)[key]?.render)
  .sort();

const POPULAR_ICONS = [
  'Newspaper','Tv','Radio','Mic','Video','Camera','Globe','Map','Navigation',
  'TrendingUp','BarChart2','DollarSign','Briefcase','Landmark','ShoppingBag',
  'Heart','HeartPulse','Stethoscope','Pill','Dumbbell',
  'Car','Plane','Bus','Train','Truck',
  'Cpu','Wifi','Code','Terminal','Smartphone','Laptop',
  'Book','BookOpen','School','Library','GraduationCap',
  'Music','Music2','Headphones','Film','Theater',
  'Utensils','Coffee','Pizza','Leaf','Sun','Moon','Cloud','Droplet',
  'Users','User','MessageSquare','MessageCircle','Mail','Send',
  'Star','Trophy','Award','Target','Flag','Zap','Rocket','Shield',
  'Clock','Calendar','Search','Settings','LayoutGrid','Folder',
].filter(name => ALL_ICON_NAMES.includes(name));

const iconLabels: Record<string, string> = {
  "Newspaper": "Jornal",
  "Tv": "Televisão",
  "Radio": "Rádio",
  "Mic": "Microfone",
  "Video": "Vídeo",
  "Camera": "Câmera",
  "Globe": "Globo",
  "Map": "Mapa",
  "Navigation": "Navegação",
  "TrendingUp": "Tendência",
  "BarChart2": "Gráfico",
  "DollarSign": "Dinheiro",
  "Briefcase": "Trabalho",
  "Landmark": "Governo",
  "ShoppingBag": "Compras",
  "Heart": "Coração",
  "HeartPulse": "Saúde",
  "Stethoscope": "Medicina",
  "Pill": "Remédios",
  "Dumbbell": "Academia",
  "Car": "Carro",
  "Plane": "Avião",
  "Bus": "Ônibus",
  "Train": "Trem",
  "Truck": "Caminhão",
  "Cpu": "Processador",
  "Wifi": "Rede sem fio",
  "Code": "Código",
  "Terminal": "Terminal",
  "Smartphone": "Celular",
  "Laptop": "Computador",
  "Book": "Livro",
  "BookOpen": "Livro aberto",
  "School": "Escola",
  "Library": "Biblioteca",
  "GraduationCap": "Educação",
  "Music": "Música",
  "Music2": "Notas",
  "Headphones": "Fones",
  "Film": "Cinema",
  "Theater": "Teatro",
  "Utensils": "Culinária",
  "Coffee": "Café",
  "Pizza": "Pizza",
  "Leaf": "Natureza",
  "Sun": "Sol",
  "Moon": "Lua",
  "Cloud": "Nuvem",
  "Droplet": "Água",
  "Users": "Pessoas",
  "User": "Pessoa",
  "MessageSquare": "Mensagem",
  "MessageCircle": "Conversa",
  "Mail": "E-mail",
  "Send": "Enviar",
  "Star": "Estrela",
  "Trophy": "Troféu",
  "Award": "Prêmio",
  "Target": "Alvo",
  "Flag": "Bandeira",
  "Zap": "Raio",
  "Rocket": "Foguete",
  "Shield": "Segurança",
  "Clock": "Relógio",
  "Calendar": "Calendário",
  "Search": "Busca",
  "Settings": "Ajustes",
  "LayoutGrid": "Grade",
  "Folder": "Pasta"
};

const MAX_SEARCH_RESULTS = 100;

export default function AdminCategories() {
  const { categories, setCategories, refetch } = useCategories();
  const [editingId, setEditingId] = useState<string | number | null>(null);
  
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string | number; name: string } | null>(null);
  const [isIconModalOpen, setIsIconModalOpen] = useState(false);
  const [iconSearchTerm, setIconSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<Partial<Category>>({
    name: '',
    slug: '',
    description: '',
    icon: 'LayoutGrid',
    showInSidebar: true,
    order: 10,
  });

  const filteredIcons = useMemo(() => {
    if (!iconSearchTerm) return POPULAR_ICONS;
    const lower = iconSearchTerm.toLowerCase();
    return ALL_ICON_NAMES.filter(name => ((iconLabels[name] || '') + ' ' + name).toLowerCase().includes(lower)).slice(0, MAX_SEARCH_RESULTS);
  }, [iconSearchTerm]);

  const filteredTotal = useMemo(() => {
    if (!iconSearchTerm) return ALL_ICON_NAMES.length;
    const lower = iconSearchTerm.toLowerCase();
    return ALL_ICON_NAMES.filter(name => ((iconLabels[name] || '') + ' ' + name).toLowerCase().includes(lower)).length;
  }, [iconSearchTerm]);

  const handleEdit = (category: Category) => {
    setEditingId(category.id);
    setFormData({
      name: category.name || '',
      slug: category.slug || '',
      description: category.description || '',
      icon: category.icon || 'LayoutGrid',
      showInSidebar: typeof category.showInSidebar === 'boolean' ? category.showInSidebar : true,
      order: category.order || 10,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string | number) => {
    try {
      await deleteCategory(id);
      await refetch();
      toast.success("Categoria excluída com sucesso.");
    } catch (e: any) {
      toast.error("Erro ao excluir a categoria: " + e.message);
    }
  };

  const clearForm = () => {
    setEditingId(null);
    setFormData({
      name: '',
      slug: '',
      description: '',
      icon: 'LayoutGrid',
      showInSidebar: true,
      order: 10,
    });
    // Focus the name input after clearing
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      nameInputRef.current?.focus();
    }, 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const finalSlug = formData.slug?.trim() || (formData.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'categoria');
      const payload: any = { ...formData, slug: finalSlug };

      // Remove undefined or empty strings that might cause validation errors
      Object.keys(payload).forEach(key => {
        if (payload[key] === undefined || payload[key] === null || payload[key] === '') {
          delete payload[key];
        }
      });

      if (editingId) {
        await updateCategory(editingId, payload);
        toast.success("Categoria atualizada com sucesso!");
      } else {
        await createCategory(payload);
        toast.success("Categoria salva com sucesso!");
      }
      
      await refetch();
      
      setShowSuccess(true);
      clearForm();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      
      setTimeout(() => {
        setShowSuccess(false);
      }, 2000);
    } catch (e: any) {
      console.error("Erro ao salvar:", e?.response || e);
      if (e.response) {
        const status = e.response.status;
        const responseData = e.response.data;
        
        if (status === 400 || status === 422) {
          if (responseData.errors) {
            let errorMessages: string[] = [];
            for (const key in responseData.errors) {
              const messages = Array.isArray(responseData.errors[key]) ? responseData.errors[key].join(', ') : responseData.errors[key];
              errorMessages.push(`${key}: ${messages}`);
            }
            toast.error(`Erro de validação:\n${errorMessages.join('\n')}`);
          } else if (responseData.message) {
            toast.error(`Erro de validação: ${responseData.message}`);
          } else if (responseData.error) {
            toast.error(`Erro: ${JSON.stringify(responseData.error)}`);
          } else {
            toast.error("Erro 400: Dados inválidos ou incompletos.");
          }
        } else if (status === 401) {
          toast.error("Erro 401: Sessão expirada ou não autorizada.");
        } else if (status === 403) {
          toast.error("Erro 403: Você não tem permissão para realizar esta ação.");
        } else if (status === 404) {
          toast.error("Erro 404: Endpoint da API não encontrado.");
        } else if (status >= 500) {
          toast.error(`Erro ${status}: Erro interno no servidor da API.`);
        } else {
          toast.error(`Erro ${status}: Ocorreu um erro na requisição.`);
        }
      } else if (e.request) {
        toast.error("Erro de rede: Não foi possível conectar à API.");
      } else {
        toast.error("Erro ao salvar a categoria: " + (e.message || 'Erro desconhecido'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 pb-8 w-full max-w-7xl mx-auto px-4 md:px-6">
      <div className="flex-1 rounded-lg border border-border bg-surface p-6 shadow-sm h-fit">
        <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2">
          {editingId ? <><Edit2 className="w-6 h-6 text-primary"/> Editar Categoria</> : <><Plus className="w-6 h-6 text-primary"/> Nova Categoria</>}
        </h2>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-heading mb-1">Nome da Categoria</label>
              <input 
                ref={nameInputRef}
                required
                type="text" 
                value={formData.name || ''} 
                onChange={e => setFormData(prev => ({...prev, name: e.target.value}))}
                className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
                placeholder="Ex: Esportes"
              />
            </div>
            <div className="flex-1">
              <p className="text-primary my-3">Prévia no menu · {formData.name || 'Nome da editoria'}</p>
              <label className="block text-sm font-medium text-heading mb-1">Endereço da editoria</label>
              {editingId && <p className="text-sm text-secondary mb-2">Mudar o endereço pode afetar links antigos.</p>}
              <input 
                type="text" 
                value={formData.slug || ''} 
                onChange={e => setFormData(prev => ({...prev, slug: e.target.value}))}
                className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
                placeholder="Ex: esportes (opcional)"
              />
            </div>
          </div>

          <div>
             <label className="block text-sm font-medium text-heading mb-1">Descrição</label>
             <textarea 
               value={formData.description || ''} 
               onChange={e => setFormData(prev => ({...prev, description: e.target.value}))}
               className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none min-h-[80px]"
               placeholder="Breve descrição sobre a categoria..."
             />
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
             <div className="flex-1">
              <label className="block text-sm font-medium text-heading mb-1">Ícone</label>
              <div className="flex items-center gap-3">
                <button 
                  type="button"
                  onClick={() => setIsIconModalOpen(true)}
                  className="flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2 hover:border-primary transition-colors focus:outline-none focus:border-primary"
                >
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center text-secondary">
                    {formData.icon && (Icons as any)[formData.icon] ? (
                      <div className="flex text-primary">
                        {(() => {
                          const PreviewIcon = (Icons as any)[formData.icon];
                          return <PreviewIcon className="w-5 h-5" />;
                        })()}
                      </div>
                    ) : (
                       <Icons.LayoutGrid className="w-5 h-5 opacity-50" />
                    )}
                  </div>
                  <span className="font-medium text-sm">{iconLabels[formData.icon || ''] || (formData.icon ? 'Ícone selecionado' : 'Selecionar ícone')}</span>
                </button>
              </div>
            </div>
            <div className="flex-1 flex flex-col justify-end pb-2">
               <label className="flex items-center gap-2 cursor-pointer">
                 <input 
                   type="checkbox" 
                   checked={formData.showInSidebar}
                   onChange={e => setFormData(prev => ({...prev, showInSidebar: e.target.checked}))}
                   className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                 />
                 <span className="text-sm font-medium text-heading">Mostrar na barra lateral?</span>
               </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-heading mb-1">Ordem (Exibição)</label>
            <input 
              required
              type="number" 
              value={formData.order || 0} 
              onChange={e => setFormData(prev => ({...prev, order: parseInt(e.target.value, 10) || 0}))}
              className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex gap-4 mt-4">
            <button 
              type="submit" 
              disabled={isSubmitting || showSuccess}
              className={`flex-1 flex items-center justify-center gap-2 rounded-md py-3 font-bold text-white transition-all active:scale-95 ${
                showSuccess ? 'bg-green-600 hover:bg-green-700' : 'bg-primary hover:bg-primary-light'
              } ${isSubmitting ? 'opacity-80 cursor-wait' : ''}`}
            >
               {showSuccess ? (
                 "Categoria Salva! ✓"
               ) : isSubmitting ? (
                 "Salvando..."
               ) : (
                 <><Save className="w-5 h-5"/> {editingId ? "Salvar Alterações" : "Salvar Categoria"}</>
               )}
            </button>
            {editingId && (
              <button type="button" onClick={clearForm} className="flex-1 flex items-center justify-center gap-2 rounded-md bg-surface-container py-3 font-semibold text-secondary transition-colors hover:bg-border">
                <X className="w-5 h-5"/> Cancelar
              </button>
            )}
          </div>
        </form>
      </div>

      <aside className="w-full lg:w-96 flex flex-col gap-4">
        <div className="rounded-lg border border-border bg-surface p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Categorias</h3>
            <button type="button" onClick={clearForm} className="flex items-center gap-1 text-xs font-semibold bg-primary text-white px-3 py-1.5 rounded hover:bg-primary-light transition-colors">
              <Plus className="w-4 h-4"/> Nova
            </button>
          </div>
          
          <div className="flex flex-col gap-4 max-h-[60vh] lg:max-h-[800px] overflow-y-auto pr-2 custom-scrollbar">
            {[...categories].sort((a,b) => a.order - b.order).map((category) => {
              const formattedIcon = (category.icon || '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
              const IconComp = (Icons as any)[formattedIcon] || Icons.LayoutGrid;
              return (
                <div key={category.id} className="flex flex-col gap-2 p-3 rounded-lg border border-border bg-background hover:border-primary/50 transition-colors">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-2">
                      <IconComp className="w-5 h-5 text-secondary" />
                      <h4 className="font-semibold text-sm leading-tight">{category.name}</h4>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button type="button" onClick={(e) => { e.preventDefault(); handleEdit(category); }} className="p-1.5 text-secondary hover:text-primary hover:bg-primary/10 rounded transition-colors" title="Editar">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={(e) => { e.preventDefault(); setDeleteConfirm({ id: category.id, name: category.name }); }} className="p-1.5 text-secondary hover:text-red-500 hover:bg-red-500/10 rounded transition-colors" title="Excluir">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-auto">
                    <span className="text-[13px] text-secondary font-mono">/{category.slug}</span>
                    <span className={`text-[13px] px-1.5 py-0.5 rounded font-semibold ${category.showInSidebar ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'}`}>
                      {category.showInSidebar ? 'Navbar: SIM' : 'Navbar: NÃO'}
                    </span>
                  </div>
                </div>
              );
            })}
            {categories.length === 0 && (
              <p className="text-center text-secondary text-sm py-4">Nenhuma categoria encontrada.</p>
            )}
          </div>
        </div>
      </aside>

      {isIconModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-surface w-full max-w-2xl rounded-xl shadow-2xl flex flex-col h-[70vh]">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="font-semibold text-lg">Selecionar Ícone</h3>
              <button 
                type="button"
                onClick={() => setIsIconModalOpen(false)} 
                className="p-1 hover:bg-surface-container rounded-md transition-colors text-secondary"
              >
                <X className="w-5 h-5"/>
              </button>
            </div>
            <div className="p-4 border-b border-border relative flex flex-col gap-2">
               <div className="relative">
                 <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-secondary" />
                 <input
                   type="text"
                   placeholder="Buscar ícone, como carro ou jornal"
                   value={iconSearchTerm}
                   onChange={e => setIconSearchTerm(e.target.value)}
                   className="w-full rounded-md border border-border bg-background pl-10 pr-4 py-2 focus:border-primary focus:outline-none text-sm"
                   autoFocus
                 />
               </div>
               <p className="text-[13px] text-secondary">
                 {iconSearchTerm
                   ? `${filteredTotal} resultado${filteredTotal !== 1 ? 's' : ''}${filteredTotal > MAX_SEARCH_RESULTS ? ` — mostrando ${MAX_SEARCH_RESULTS}` : ''}`
                   : `${ALL_ICON_NAMES.length} ícones disponíveis. Pesquise para encontrar qualquer um.`
                 }
               </p>
            </div>
            <div className="overflow-y-auto p-4 custom-scrollbar flex-1">
               <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                 {filteredIcons.map(iconName => {
                   const IconComp = (Icons as any)[iconName] || Icons.Circle;
                   const isSelected = formData.icon === iconName;
                   return (
                     <button
                       key={iconName}
                       type="button"
                       onClick={() => {
                         setFormData(prev => ({...prev, icon: iconName}));
                         setIsIconModalOpen(false);
                         setIconSearchTerm('');
                       }}
                       className={`flex flex-col items-center justify-center p-3 gap-2 rounded-lg border transition-all ${
                         isSelected
                           ? 'border-primary bg-primary/10 text-primary'
                           : 'border-transparent hover:border-border hover:bg-surface-container text-secondary'
                       }`}
                       title={iconLabels[iconName] || iconName}
                     >
                       <IconComp className="w-6 h-6" />
                       <span className="text-[13px] truncate w-full text-center">{iconLabels[iconName] || iconName}</span>
                     </button>
                   );
                 })}
                 {filteredIcons.length === 0 && (
                   <div className="col-span-full py-8 text-center text-secondary text-sm">
                     Nenhum ícone encontrado.
                   </div>
                 )}
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmar Exclusão de Categoria */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-surface w-full max-w-sm rounded-xl shadow-2xl border border-border p-6 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-base text-[#313131]">Excluir categoria?</h3>
                <p className="text-sm text-secondary mt-1 leading-snug">
                  "<span className="font-semibold text-[#313131]">{deleteConfirm.name}</span>" será removida permanentemente. Esta ação não pode ser desfeita.
                </p>
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-md text-sm font-semibold text-secondary hover:bg-surface-container transition-colors border border-border"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deleteConfirm.id;
                  setDeleteConfirm(null);
                  await handleDelete(id);
                }}
                className="px-4 py-2 rounded-md text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors"
              >
                Sim, excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
