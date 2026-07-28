import { useLocation } from 'react-router-dom';
import SEO from '../components/SEO';
import NotFoundBlock from '../components/NotFoundBlock';

export default function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <>
      <SEO title="Página não encontrada" noindex url={pathname} />
      <NotFoundBlock
        title="Página não encontrada"
        message="O endereço que você acessou não existe, foi movido ou não está mais disponível."
      />
    </>
  );
}
