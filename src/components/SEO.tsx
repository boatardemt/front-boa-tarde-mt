import { Helmet } from 'react-helmet-async';

interface SEOProps {
  title?: string;
  description?: string;
  type?: string;
  image?: string;
  url?: string;
  structuredData?: Record<string, any>;
}

const SITE_NAME = import.meta.env.VITE_SITE_NAME || 'BoaTardeMT';
const DEFAULT_DESCRIPTION = import.meta.env.VITE_SITE_DESCRIPTION || 'Portal de notícias de Mato Grosso. Acompanhe as últimas notícias de política, economia, esportes, cultura e muito mais do estado e do Brasil.';
const BASE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

export default function SEO({
  title = `${SITE_NAME} - Portal de Notícias de Mato Grosso`,
  description = DEFAULT_DESCRIPTION,
  type = 'website',
  image = import.meta.env.VITE_DEFAULT_IMAGE ?? 'https://images.boatardemt.com/3bb695ad-c6fb-4be3-9613-6604118a2da3.webp',
  url = `${BASE_URL}/`,
  structuredData
}: SEOProps) {
  const isHome = title === `${SITE_NAME} - Portal de Notícias de Mato Grosso`;
  const siteTitle = isHome ? title : `${title} | ${SITE_NAME}`;

  return (
    <Helmet>
      <title>{siteTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />

      {/* Open Graph */}
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={siteTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={url} />
      <meta name="twitter:title" content={siteTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />

      {/* JSON-LD */}
      {structuredData && (
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      )}
    </Helmet>
  );
}
