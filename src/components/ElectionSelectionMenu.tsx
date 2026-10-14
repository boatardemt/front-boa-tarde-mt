import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface ElectionMenuOption { value: string; label: string; color?: string }

export default function ElectionSelectionMenu({
  label, value, options, onSelect, className = '', searchable = false,
}: {
  label: string;
  value: string;
  options: ElectionMenuOption[];
  onSelect: (value: string) => void;
  className?: string;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find(option => option.value === value);
  const visible = searchable ? options.filter(option => option.label.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))) : options;

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return <div ref={root} className={`relative min-w-0 ${className}`}>
    <button type="button" aria-label={`${label}: ${selected?.label || value}`} aria-expanded={open} aria-controls={listId} aria-haspopup="listbox" onClick={() => { setSearch(''); setOpen(previous => !previous); }} className="flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-full border border-white/15 bg-[#20201f]/95 px-3 text-xs font-semibold text-white shadow-sm transition hover:border-white/30 focus-visible:outline-2 focus-visible:outline-[#b696ff]">
      <span className="flex min-w-0 items-center gap-2 truncate">{selected?.color && <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20" style={{ backgroundColor: selected.color }} />}<span className="truncate">{selected?.label || label}</span></span><ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[#a7a49d] transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div id={listId} role="listbox" aria-label={label} className="absolute right-0 top-full z-50 mt-2 max-h-[min(52dvh,350px)] w-[min(300px,calc(100vw-24px))] overflow-y-auto rounded-xl border border-white/15 bg-[#20201f] p-1.5 shadow-[0_18px_55px_rgba(0,0,0,.6)] [scrollbar-color:#66635f_transparent]">
      {searchable && <label className="sticky top-0 z-10 mb-1 flex items-center gap-2 rounded-lg border border-white/10 bg-[#2b2a28] px-2.5 text-[#aaa9a3]"><Search className="h-3.5 w-3.5" /><span className="sr-only">Buscar {label.toLocaleLowerCase('pt-BR')}</span><input value={search} onChange={event => setSearch(event.target.value)} autoFocus placeholder="Buscar…" className="h-9 min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-[#aaa9a3]" /></label>}
      {visible.length ? visible.map(option => <button key={option.value} type="button" role="option" aria-selected={value === option.value} onClick={() => { onSelect(option.value); setOpen(false); }} className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition hover:bg-white/10 ${value === option.value ? 'bg-[#383533] font-semibold text-white' : 'text-[#deddd8]'}`}><span className="flex min-w-0 items-center gap-2 truncate">{option.color && <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20" style={{ backgroundColor: option.color }} />}<span className="truncate">{option.label}</span></span>{value === option.value && <Check className="h-3.5 w-3.5 shrink-0 text-[#c5afff]" />}</button>) : <p className="px-3 py-3 text-xs text-[#aaa9a3]">Nenhum resultado.</p>}
    </div>}
  </div>;
}
