import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Save, Vote, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../../services/api';
import { useConfig, CONFIG_QUERY_KEY } from '../../lib/configService';
import { DEFAULT_ELECTION_CONFIG, ELECTION_STATES, ElectionConfig, electionOffices, readElectionConfig, validOffice } from '../../lib/elections';
import ElectionTicker from '../ElectionTicker';

const field = 'mt-1 w-full rounded-md border border-border bg-surface px-3 py-2.5 text-sm';

export default function ElectionLayoutPanel() {
  const queryClient = useQueryClient();
  const { data: config, isLoading, isError } = useConfig();
  const [draft, setDraft] = useState<ElectionConfig>({ ...DEFAULT_ELECTION_CONFIG });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => { if (config && !dirty) setDraft(readElectionConfig(config.electionConfig)); }, [config, dirty]);

  const update = (patch: Partial<ElectionConfig>) => {
    setDirty(true);
    setDraft(prev => {
      const next = { ...prev, ...patch };
      next.defaultOffice = validOffice(next.defaultUF, next.defaultRound, next.defaultOffice);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const response = await apiClient.patch('/admin/config', { electionConfig: JSON.stringify(draft) });
      const updated = response.data?.data ?? response.data;
      queryClient.setQueryData(CONFIG_QUERY_KEY, updated);
      setDraft(readElectionConfig(updated.electionConfig)); setDirty(false);
      toast.success(draft.enabled ? 'Apuração eleitoral ativada na home!' : 'Apuração eleitoral desativada.');
    } catch { toast.error('Não foi possível salvar a configuração eleitoral.'); }
    finally { setSaving(false); }
  };

  return <div className="rounded-lg border border-border bg-surface p-4 shadow-sm md:p-6">
    <h2 className="flex items-center gap-2 text-xl font-black"><Vote className="h-5 w-5 text-primary" />Apuração das Eleições 2026</h2>
    <p className="mt-1 text-sm text-secondary">A home mostra uma faixa horizontal somente com a disputa escolhida abaixo. O botão Apuração completa abre a página com todos os filtros e candidatos.</p>
    {isError && <p role="alert" className="mt-3 text-sm text-red-700">Não foi possível carregar a configuração. Recarregue a página antes de salvar.</p>}
    <fieldset disabled={isLoading || isError || saving} className="mt-5 disabled:opacity-60">
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-border bg-background p-4">
        <span><strong className="block text-sm">Exibir apuração na página inicial</strong><span className="text-xs text-secondary">Ative quando desejar acompanhar os resultados oficiais.</span></span>
        <input type="checkbox" checked={draft.enabled} onChange={e => update({ enabled: e.target.checked })} className="h-5 w-5 accent-primary" />
      </label>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-bold">Título da faixa<input maxLength={100} value={draft.title} onChange={e => update({ title: e.target.value })} className={field} /></label>
        <label className="text-sm font-bold">Posição na home<select value={draft.position} onChange={e => update({ position: e.target.value as ElectionConfig['position'] })} className={field}><option value="before_hero">Acima das notícias em destaque</option><option value="after_hero">Abaixo das notícias em destaque</option></select></label>
        <label className="text-sm font-bold">Abrangência da faixa<select value={draft.defaultUF} onChange={e => update({ defaultUF: e.target.value })} className={field}>{ELECTION_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
        <label className="text-sm font-bold">Cargo da faixa<select value={draft.defaultOffice} onChange={e => update({ defaultOffice: Number(e.target.value) })} className={field}>{electionOffices(draft.defaultUF, draft.defaultRound).map(o => <option key={o.code} value={o.code}>{o.name}</option>)}</select></label>
        <label className="text-sm font-bold">Turno da faixa<select value={draft.defaultRound} onChange={e => update({ defaultRound: Number(e.target.value) })} className={field}><option value={1}>1º turno</option><option value={2}>2º turno</option></select></label>
      </div>
      <p className="mt-4 text-xs text-secondary">Fonte: TSE. Consulta automática a cada 30 segundos. Resultados e fotos são exibidos quando disponíveis. Brasil mostra presidente; os demais cargos são disputados por estado. O 2º turno fica aguardando a divulgação correspondente.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={save} disabled={!dirty || saving} className="flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'Salvando…' : 'Salvar apuração eleitoral'}</button>
        <button type="button" onClick={() => setPreview(!preview)} className="flex items-center gap-2 rounded-md border border-border px-4 py-2.5 text-sm font-bold"><Eye className="h-4 w-4" />{preview ? 'Fechar prévia' : 'Visualizar quadro'}</button>
      </div>
    </fieldset>
    {preview && <div className="mt-6"><p className="mb-3 text-xs font-bold text-secondary">Prévia da faixa · usa dados oficiais; não altera a home até salvar.</p><ElectionTicker key={`${draft.defaultUF}:${draft.defaultOffice}:${draft.defaultRound}`} config={{ ...draft, enabled: true }} /></div>}
  </div>;
}
