import { lazy, Suspense, useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import CookieBanner from './components/CookieBanner';
import { useCookieConsent } from './lib/cookieConsent';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Sidebar from './components/Sidebar';
import RightSidebar from './components/RightSidebar';
import ClimaWidget from './components/widgets/ClimaWidget';
import MaisLidasWidget from './components/widgets/MaisLidasWidget';
import FootballWidget from './components/widgets/FootballWidget';
import LiveBanner from './components/LiveBanner';
import SessionInvalidatedModal from './components/SessionInvalidatedModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { Toaster } from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { fetchConfig, CONFIG_QUERY_KEY } from './lib/configService';

import { useContentVersion } from './hooks/useContentVersion';
import Home from './pages/Home';

const ArticleDetail = lazy(() => import('./pages/ArticleDetail'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const LatestPage = lazy(() => import('./pages/LatestPage'));
const AllNewsPage = lazy(() => import('./pages/AllNewsPage'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminArticlePreview = lazy(() => import('./pages/AdminArticlePreview'));
const ListingPage = lazy(() => import('./pages/ListingPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const EditorialPage = lazy(() => import('./pages/EditorialPage'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const CorrectionsPage = lazy(() => import('./pages/CorrectionsPage'));
const AuthorPage = lazy(() => import('./pages/AuthorPage'));
const ElectionBroadcastPage = lazy(() => import('./pages/ElectionBroadcastPage'));

function LegacyElectionRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('round', '2');
  if (!['1', '3'].includes(params.get('office') || '')) params.set('office', '1');
  return <Navigate replace to={`/eleicoes-2026/segundo-turno?${params}`} />;
}
const ElectionCandidatePage = lazy(() => import('./pages/ElectionCandidatePage'));
const SecondRoundPage = lazy(() => import('./pages/SecondRoundPage'));

function FullPageSpinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token, loading } = useAuth();
  if (loading) return <div className="p-8 text-center">Verificando sessão...</div>;
  if (!token) return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname !== '/all') window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppContent() {
  useContentVersion();
  const queryClient = useQueryClient();
  const location = useLocation();

  useEffect(() => {
    queryClient.prefetchQuery({
      queryKey: CONFIG_QUERY_KEY,
      queryFn: fetchConfig,
      staleTime: 5 * 60 * 1000,
    });
  }, [queryClient]);

  // GA4 SPA page_view em mudança de rota
  useEffect(() => {
    const gtag = (window as any).gtag;
    if (typeof gtag !== 'function') return;
    gtag('event', 'page_view', {
      page_path: location.pathname + location.search,
      page_title: document.title,
      page_location: window.location.href,
    });
  }, [location.pathname, location.search]);
  const isAdmin = location.pathname.startsWith('/admin') || ['/forgot-password','/reset-password'].includes(location.pathname);
  const isSecondRound = location.pathname === '/eleicoes-2026/segundo-turno';
  // ArticleDetail has its own aside — avoid 4-column layout
  const isArticle = location.pathname.startsWith('/article/');
  const isElection = location.pathname === '/eleicoes-2026' || location.pathname.startsWith('/eleicoes-2026/');
  const showRightSidebar = !isAdmin && !isArticle && !isElection;

  return (
    <div className={`flex min-h-screen flex-col selection:bg-primary/20 ${isSecondRound ? 'bg-[#10100f] text-white' : isElection ? 'bg-background' : 'portal bg-background'}`}>
      {!isSecondRound && <Navbar />}
      {!isAdmin && !isSecondRound && <LiveBanner />}
      <div
        className={`mx-auto flex flex-1 ${
          isAdmin || isSecondRound ? 'w-full' : 'w-full max-w-[1600px] px-4 py-4 md:py-6 md:px-6'
        }`}
      >
        {!isAdmin && !isSecondRound && <Sidebar />}
        <main className={`flex-1 min-w-0 ${!isAdmin ? '' : 'w-full max-w-none'}`}>
          <ErrorBoundary>
            <Suspense fallback={<FullPageSpinner />}>
              <Routes location={location} key={location.pathname}>
                <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
                <Route path="/eleicoes-2026" element={<LegacyElectionRedirect />} />
                <Route path="/eleicoes-2026/segundo-turno" element={<PageWrapper><SecondRoundPage /></PageWrapper>} />
                <Route path="/eleicoes-2026/candidato/:candidateId" element={<PageWrapper><ElectionCandidatePage /></PageWrapper>} />
                <Route path="/about" element={<PageWrapper><AboutPage /></PageWrapper>} />
                <Route path="/latest" element={<PageWrapper><LatestPage /></PageWrapper>} />
                <Route path="/all" element={<PageWrapper><AllNewsPage /></PageWrapper>} />
                <Route path="/admin" element={<PageWrapper><AdminLogin /></PageWrapper>} />
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute>
                      <PageWrapper><AdminDashboard /></PageWrapper>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/preview-noticia"
                  element={
                    <ProtectedRoute>
                      <PageWrapper><AdminArticlePreview /></PageWrapper>
                    </ProtectedRoute>
                  }
                />
                <Route path="/article/:id" element={<PageWrapper><ArticleDetail /></PageWrapper>} />
                <Route path="/cidade/:slug" element={<PageWrapper><CategoryPage thematic /></PageWrapper>} />
                <Route path="/assunto/:slug" element={<PageWrapper><CategoryPage thematic /></PageWrapper>} />
                <Route path="/category/:slug" element={<PageWrapper><CategoryPage /></PageWrapper>} />
                <Route path="/autor/:slug" element={<PageWrapper><AuthorPage /></PageWrapper>} />
                <Route path="/search" element={<PageWrapper><SearchPage /></PageWrapper>} />
                <Route path="/listing/:id" element={<PageWrapper><ListingPage /></PageWrapper>} />
                <Route path="/privacidade" element={<PageWrapper><PrivacyPage /></PageWrapper>} />
                <Route path="/termos" element={<PageWrapper><TermsPage /></PageWrapper>} />
                <Route path="/contato" element={<PageWrapper><ContactPage /></PageWrapper>} />
                <Route path="/conselho-editorial" element={<PageWrapper><EditorialPage /></PageWrapper>} />
                <Route path="/correcoes" element={<PageWrapper><CorrectionsPage /></PageWrapper>} />
                <Route path="/forgot-password" element={<PageWrapper><ForgotPassword /></PageWrapper>} />
                <Route path="/reset-password" element={<PageWrapper><ResetPassword /></PageWrapper>} />
                <Route path="*" element={<PageWrapper><NotFoundPage /></PageWrapper>} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
        {showRightSidebar && <RightSidebar />}
      </div>
      {!isAdmin && !isElection && (
        <div className="lg:hidden w-full max-w-[1600px] mx-auto px-4 pb-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <ClimaWidget />
          <MaisLidasWidget />
          <FootballWidget />
        </div>
      )}
      {!isSecondRound && <Footer />}
    </div>
  );
}

// GA4 measurement ID + Google Tag (unified — configura GA4, Ads e demais produtos)
const GA_ID = 'G-VQRB0Y7373';
const GT_ID = 'GT-55JLKF4C';
// Microsoft Clarity project ID
const CLARITY_ID = 'xmwnsimfly';

function ConditionalAnalytics() {
  const { isAccepted } = useCookieConsent();

  useEffect(() => {
    if (!isAccepted) return;
    if (document.querySelector('script[src*="googletagmanager"]')) return;
    // Carrega o script gtag.js uma única vez (usa o GA4 ID como entry point)
    const s1 = document.createElement('script');
    s1.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    s1.async = true;
    document.head.appendChild(s1);
    // Inicializa dataLayer, GA4 e Google Tag (GT-)
    const s2 = document.createElement('script');
    s2.text = [
      'window.dataLayer=window.dataLayer||[];',
      'function gtag(){dataLayer.push(arguments);}',
      "gtag('js',new Date());",
      `gtag('config','${GA_ID}');`,
      `gtag('config','${GT_ID}');`,
    ].join('');
    document.head.appendChild(s2);
  }, [isAccepted]);

  // Microsoft Clarity — só carrega depois de "Aceitar" no CookieBanner.
  useEffect(() => {
    if (!isAccepted) return;
    if ((window as any).clarity) return;
    const s = document.createElement('script');
    s.text = [
      '(function(c,l,a,r,i,t,y){',
      '  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};',
      '  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i+"?ref=bwt";',
      '  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);',
      `})(window, document, "clarity", "script", "${CLARITY_ID}");`,
    ].join('\n');
    document.head.appendChild(s);
  }, [isAccepted]);

  if (!isAccepted) return null;
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}

export default function App() {
  if (window.location.pathname.startsWith('/eleicoes-2026/segundo-turno/obs/')) {
    return <Router><ErrorBoundary><Suspense fallback={<FullPageSpinner />}><Routes><Route path="/eleicoes-2026/segundo-turno/obs/:screen" element={<ElectionBroadcastPage />} /></Routes></Suspense></ErrorBoundary></Router>;
  }
  return (
    <AuthProvider>
      <Toaster position="top-right" />
      <Router>
        <ScrollToTop />
        <AppContent />
        <CookieBanner />
        <ConditionalAnalytics />
        <SessionInvalidatedModal />
      </Router>
    </AuthProvider>
  );
}

