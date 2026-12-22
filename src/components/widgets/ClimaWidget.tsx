import { useQuery } from '@tanstack/react-query';

import { Sun, Cloud, CloudSun, CloudFog, CloudLightning, CloudRain } from 'lucide-react';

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
  if (!res.ok) throw new Error('fetch failed');
  return res.json();
}

export default function ClimaWidget() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['clima'],
    queryFn: fetchClima,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  // isError (not just !data) so a genuine fetch failure shows a distinct
  // message instead of pulsing the loading skeleton forever — indistinguishable
  // from "still loading" otherwise.
  if (isError) return (
    <div className="border-t border-border pt-3">
      <h2 className="text-[13px] font-semibold text-secondary mb-2.5">Tempo agora</h2>
      <p className="text-xs text-secondary">Não foi possível carregar o clima agora.</p>
    </div>
  );

  if (isLoading || !data?.current) return (
    <div className="border-t border-border pt-3">
      <div className="h-2.5 w-16 bg-[#e8e8e8] rounded animate-pulse mb-2.5" />
      <div className="flex justify-between items-center">
        <div className="flex flex-col gap-1.5">
          <div className="h-9 w-14 bg-[#e8e8e8] rounded animate-pulse" />
          <div className="h-2.5 w-24 bg-[#e8e8e8] rounded animate-pulse" />
          <div className="h-2 w-20 bg-[#e8e8e8] rounded animate-pulse" />
        </div>
        <div className="w-[60px] h-[60px] bg-[#e8e8e8] rounded-full animate-pulse" />
      </div>
    </div>
  );

  const { temperature_2m, weathercode, relativehumidity_2m } = data.current;
  const temp = Math.round(temperature_2m);
  const Icon = weathercode === 0 ? Sun : weathercode < 3 ? CloudSun : weathercode === 3 ? Cloud :
    weathercode <= 48 ? CloudFog : weathercode >= 95 || weathercode === 82 ? CloudLightning : CloudRain;

  return (
    <div className="border-t border-border pt-3">
      <h2 className="text-[13px] font-semibold text-secondary mb-2.5">Tempo agora</h2>
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-semibold text-foreground leading-none">{temp}°</span>
            <span className="text-sm font-semibold text-secondary">C</span>
          </div>
          <p className="text-[13px] text-secondary mt-2">Cuiabá · {WMO_LABEL[weathercode] ?? '—'}</p>
          <p className="text-[13px] text-secondary">Umidade de {relativehumidity_2m}%</p>
        </div>
        <Icon aria-hidden="true" className="size-8 shrink-0 text-secondary" strokeWidth={1.5} />
      </div>
    </div>
  );
}
