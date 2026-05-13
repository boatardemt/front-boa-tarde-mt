import { useQuery } from '@tanstack/react-query';

const WMO_EMOJI: Record<number, string> = {
  0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',48:'🌫️',
  51:'🌦️',53:'🌦️',55:'🌧️',61:'🌧️',63:'🌧️',65:'🌧️',
  80:'🌦️',81:'🌦️',82:'⛈️',95:'⛈️',96:'⛈️',99:'⛈️',
};

async function fetchClima() {
  const res = await fetch(
    'https://api.open-meteo.com/v1/forecast?latitude=-15.5989&longitude=-56.0949&current=temperature_2m,weathercode,relativehumidity_2m&timezone=America%2FCuiaba'
  );
  return res.json();
}

export default function ClimaWidget() {
  const { data, isLoading } = useQuery({
    queryKey: ['clima'],
    queryFn: fetchClima,
    staleTime: 10 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-4 animate-pulse">
        <div className="h-3 w-16 bg-[#e8e8e8] rounded mb-3" />
        <div className="h-8 w-20 bg-[#e8e8e8] rounded" />
      </div>
    );
  }

  if (!data?.current) return null;

  const { temperature_2m, weathercode, relativehumidity_2m } = data.current;

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-3">Clima · Cuiabá</p>
      <div className="flex items-center gap-3">
        <span className="text-3xl">{WMO_EMOJI[weathercode] ?? '🌡️'}</span>
        <div>
          <div className="text-2xl font-black text-[#313131] leading-none">{Math.round(temperature_2m)}°C</div>
          <div className="text-[11px] text-secondary mt-0.5">{relativehumidity_2m}% umidade 💧</div>
        </div>
      </div>
    </div>
  );
}
