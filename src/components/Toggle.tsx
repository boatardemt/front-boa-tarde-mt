interface Props {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
}

export default function Toggle({ checked, onChange, label }: Props) {
  return (
    <label className="flex items-center justify-between gap-3 min-h-11 cursor-pointer">
      <span className="text-sm font-medium">{label}</span>
      <button
        type="button"
        role="switch" aria-label={label}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ${checked ? 'bg-primary' : 'bg-border'}`}
      >
        <span
          className="absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow"
          style={{ transform: checked ? 'translateX(16px)' : 'translateX(0)', transition: 'transform 0.2s ease' }}
        />
      </button>
    </label>
  );
}
