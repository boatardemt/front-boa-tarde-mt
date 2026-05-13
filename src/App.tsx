import { lazy, Suspense, useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Sidebar from './components/Sidebar';
import RightSidebar from './components/RightSidebar';
import LiveBanner from './components/LiveBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { motion, AnimatePresence } from 'motion/react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { Toaster } from 'react-hot-toast';

import { useContentVersion } from './hooks/useContentVersion';

const Home = lazy(() => import('./pages/Home'));
const ArticleDetail = lazy(() => import('./pages/ArticleDetail'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const LatestPage = lazy(() => import('./pages/LatestPage'));
const AllNewsPage = lazy(() => import('./pages/AllNewsPage'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const ListingPage = lazy(() => import('./pages/ListingPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const EditorialPage = lazy(() => import('./pages/EditorialPage'));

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
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function AppContent() {
  useContentVersion();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  // ArticleDetail has its own aside — avoid 4-column layout
  const isArticle = location.pathname.startsWith('/article/');
  const showRightSidebar = !isAdmin && !isArticle;

  return (
    <div className="flex min-h-screen flex-col bg-background selection:bg-primary/20">
      <Navbar />
      {!isAdmin && <LiveBanner />}
      <div
        className={`mx-auto flex flex-1 ${
          isAdmin ? 'w-full' : 'w-full max-w-[1600px] px-4 py-8 md:px-6'
        }`}
      >
        {!isAdmin && <Sidebar />}
        <main className={`flex-1 min-w-0 ${!isAdmin ? 'overflow-x-hidden' : 'w-full max-w-none'}`}>
          <ErrorBoundary>
            <Suspense fallback={<FullPageSpinner />}>
              <AnimatePresence mode="wait">
                <Routes location={location} key={location.pathname}>
                  <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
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
                  <Route path="/article/:id" element={<PageWrapper><ArticleDetail /></PageWrapper>} />
                  <Route path="/category/:slug" element={<PageWrapper><CategoryPage /></PageWrapper>} />
                  <Route path="/search" element={<PageWrapper><SearchPage /></PageWrapper>} />
                  <Route path="/listing/:id" element={<PageWrapper><ListingPage /></PageWrapper>} />
                  <Route path="/privacidade" element={<PageWrapper><PrivacyPage /></PageWrapper>} />
                  <Route path="/termos" element={<PageWrapper><TermsPage /></PageWrapper>} />
                  <Route path="/contato" element={<PageWrapper><ContactPage /></PageWrapper>} />
                  <Route path="/conselho-editorial" element={<PageWrapper><EditorialPage /></PageWrapper>} />
                </Routes>
              </AnimatePresence>
            </Suspense>
          </ErrorBoundary>
        </main>
        {showRightSidebar && <RightSidebar />}
      </div>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" />
      <Router>
        <ScrollToTop />
        <AppContent />
      </Router>
      <Analytics />
    </AuthProvider>
  );
}
