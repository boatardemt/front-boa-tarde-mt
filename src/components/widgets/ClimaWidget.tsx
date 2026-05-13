import { useQuery } from '@tanstack/react-query';

const WMO_EMOJI: Record<number, string> = {
  0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',48:'🌫️',
  51:'🌦️',53:'🌦️',55:'🌧️',61:'🌧️',63:'🌧️',65:'🌧️',
  80:'🌦️',81:'🌦️',82:'⛈️',95:'⛈️',96:'⛈️',99:'⛈️',
};

const WMO_LABEL: Record<number, string> = {
  0:'Céu limpo',1:'Poucas nuvens',2:'Parcialmente nublado',3:'Nublado',
  45:'Nevoeiro',48:'Nevoeiro',51:'Garoa leve',53:'Garoa',55:'Garoa forte',
  61:'Chuva leve',63:'Chuva moderada',65:'Chuva forte',
  80:'Pancadas leves',81:'Pancadas',82:'Pancadas fortes',
  95:'Trovoada',96:'Trovoada c/ granizo',99:'Trovoada c/ granizo',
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
        <div className="h-7 w-14 bg-[#e8e8e8] rounded mb-2" />
        <div className="h-3 w-20 bg-[#e8e8e8] rounded" />
      </div>
    );
  }

  if (!data?.current) return null;

  const { temperature_2m, weathercode, relativehumidity_2m } = data.current;

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="text-[9px] font-black uppercase tracking-widest text-primary mb-3">Clima · Cuiabá</p>
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-3xl leading-none">{WMO_EMOJI[weathercode] ?? '🌡️'}</span>
        <span className="text-3xl font-black text-[#313131] leading-none">{Math.round(temperature_2m)}°C</span>
      </div>
      <p className="text-[10px] text-secondary leading-tight truncate">
        {WMO_LABEL[weathercode] ?? 'Cuiabá'} · {relativehumidity_2m}% 💧
      </p>
    </div>
  );
}
