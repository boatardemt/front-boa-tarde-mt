import { Helmet } from 'react-helmet-async';

interface SEOProps {
  title?: string;
  description?: string;
  type?: string;
  image?: string;
  imageAlt?: string;
  url?: string;
  noindex?: boolean;
  structuredData?: Record<string, any> | Record<string, any>[];
}

const SITE_NAME = import.meta.env.VITE_SITE_NAME || 'Boa Tarde MT';
const DEFAULT_DESCRIPTION = import.meta.env.VITE_SITE_DESCRIPTION || 'Portal de notícias de Mato Grosso. Acompanhe as últimas notícias de política, economia, esportes, cultura e muito mais do estado e do Brasil.';
const BASE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

export default function SEO({
  title = `${SITE_NAME} - Portal de Notícias de Mato Grosso`,
  description = DEFAULT_DESCRIPTION,
  type = 'website',
  image = import.meta.env.VITE_DEFAULT_IMAGE ?? 'https://images.boatardemt.com/3bb695ad-c6fb-4be3-9613-6604118a2da3.webp',
  imageAlt,
  url = `${BASE_URL}/`,
  noindex = false,
  structuredData
}: SEOProps) {
  const isHome = title === `${SITE_NAME} - Portal de Notícias de Mato Grosso`;
  const siteTitle = isHome ? title : `${title} | ${SITE_NAME}`;
  const absoluteUrl = /^https?:\/\//i.test(url) ? url : `${BASE_URL}${url.startsWith('/') ? url : `/${url}`}`;
  const absoluteImage = /^https?:\/\//i.test(image) ? image : `${BASE_URL}${image.startsWith('/') ? image : `/${image}`}`;
  const schemas = structuredData
    ? (Array.isArray(structuredData) ? structuredData : [structuredData])
    : [];

  return (
    <Helmet>
      <title>{siteTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={absoluteUrl} />
      {noindex && <meta name="robots" content="noindex, follow" />}

      {/* Open Graph */}
      <meta property="og:type" content={type} />
      <meta property="og:locale" content="pt_BR" />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:url" content={absoluteUrl} />
      <meta property="og:title" content={siteTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={absoluteImage} />
      <meta property="og:image:alt" content={imageAlt || title} />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={absoluteUrl} />
      <meta name="twitter:title" content={siteTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={absoluteImage} />
      <meta name="twitter:image:alt" content={imageAlt || title} />

      {/* JSON-LD */}
      {schemas.map((schema, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
}
