import { Helmet } from 'react-helmet-async';

interface SEOProps {
  title?: string;
  description?: string;
  type?: string;
  image?: string;
  url?: string;
  structuredData?: Record<string, any>;
}

export default function SEO({ 
  title = 'Boa Tarde MT - Notícias de Mato Grosso', 
  description = 'As principais notícias de Mato Grosso, Brasil e Mundo.',
  type = 'website',
  image = 'https://portal.boatardemt.com.br/og-image.jpg',
  url = 'https://portal.boatardemt.com.br/',
  structuredData
}: SEOProps) {
  const siteTitle = title === 'Boa Tarde MT - Notícias de Mato Grosso' ? title : `${title} | Boa Tarde MT`;

  return (
    <Helmet>
      {/* Primeiras tags */}
      <title>{siteTitle}</title>
      <meta name="description" content={description} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={siteTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />

      {/* Twitter */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:url" content={url} />
      <meta property="twitter:title" content={siteTitle} />
      <meta property="twitter:description" content={description} />
      <meta property="twitter:image" content={image} />
      
      {/* JSON-LD Structured Data */}
      {structuredData && (
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      )}
    </Helmet>
  );
}
