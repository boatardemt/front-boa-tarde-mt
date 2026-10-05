import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import SEO from '../components/SEO';
import ElectionResults from '../components/ElectionResults';
import { useConfig } from '../lib/configService';
import { readElectionConfig } from '../lib/elections';

export default function ElectionsPage() {
  const { data, isLoading } = useConfig();
  const config = readElectionConfig(data?.electionConfig);
  return <div className="mx-auto max-w-6xl font-sans">
    <SEO title="Apuração das Eleições 2026" description="Acompanhe os resultados oficiais das Eleições 2026 por estado, município, cargo e turno, com votos, fotos dos candidatos e totalização do TSE." url="/eleicoes-2026" />
    <Link to="/" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-secondary transition hover:text-primary"><ArrowLeft className="h-3.5 w-3.5" />Voltar para as notícias</Link>
    {isLoading ? <div className="h-72 animate-pulse rounded-xl border border-border bg-surface" aria-label="Carregando apuração" /> : <ElectionResults config={{ ...config, enabled: true }} />}
  </div>;
}
