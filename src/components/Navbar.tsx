import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, Menu, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useCategories } from '../lib/store';
import { AnimatePresence, motion } from 'motion/react';

export default function Navbar() {
  const [searchValue, setSearchValue] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { categories } = useCategories();
  const navigate = useNavigate();
  const location = useLocation();

  // Lock body scroll when mobile menu open (iOS + Android)
  useEffect(() => {
    if (isMobileMenuOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflowY = 'scroll';
    } else {
      const scrollY = document.body.style.top;
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      document.body.style.overflowY = '';
      if (scrollY) {
        window.scrollTo(0, parseInt(scrollY || '0') * -1);
      }
    }
    return () => {
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      document.body.style.overflowY = '';
    };
  }, [isMobileMenuOpen]);

  const handleSearch = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && searchValue.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchValue.trim())}`);
      setSearchValue('');
      setIsMobileMenuOpen(false);
    }
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (location.pathname === path) {
      e.preventDefault();
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border bg-surface/80 backdrop-blur-md">
        <div className="container mx-auto flex h-14 md:h-20 max-w-6xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-6 md:gap-8">
            <Link to="/" className="flex items-center gap-3" onClick={(e) => { handleLinkClick(e, '/'); setIsMobileMenuOpen(false); }}>
              <img src="https://image-storage-production-74d9.up.railway.app/3bb695ad-c6fb-4be3-9613-6604118a2da3.webp?w=112" alt="Boa Tarde MT" width={56} height={56} className="w-9 h-9 md:w-14 md:h-14 object-contain" />
              <div className="hidden sm:flex flex-col leading-tight">
                <span className="text-base font-black text-foreground tracking-tight">Boa Tarde</span>
                <span className="text-base font-black text-primary tracking-tight -mt-0.5">Mato Grosso</span>
              </div>
            </Link>
            <nav className="hidden md:h-20 items-center gap-6 md:flex">
              <Link to="/" onClick={(e) => handleLinkClick(e, '/')} className={`flex h-full items-center text-sm font-medium transition-colors hover:text-primary ${location.pathname === '/' ? 'text-primary border-b-2 border-primary' : 'text-secondary'}`}>
                Início
              </Link>
              <Link to="/all" onClick={(e) => handleLinkClick(e, '/all')} className={`flex h-full items-center text-sm font-medium transition-colors hover:text-primary ${location.pathname === '/all' ? 'text-primary border-b-2 border-primary' : 'text-secondary'}`}>
                Todas as Notícias
              </Link>
              <Link to="/latest" onClick={(e) => handleLinkClick(e, '/latest')} className={`flex h-full items-center text-sm font-medium transition-colors hover:text-primary ${location.pathname === '/latest' ? 'text-primary border-b-2 border-primary' : 'text-secondary'}`}>
                Recentes
              </Link>
              <Link to="/about" onClick={(e) => handleLinkClick(e, '/about')} className={`flex h-full items-center text-sm font-medium transition-colors hover:text-primary ${location.pathname === '/about' ? 'text-primary border-b-2 border-primary' : 'text-secondary'}`}>
                Sobre
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative hidden sm:block">
              <input
                type="text"
                placeholder="Buscar..."
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={handleSearch}
                className="h-9 w-48 rounded-md border border-border bg-background pl-4 pr-8 text-sm focus:border-primary focus:outline-none transition-all"
              />
              <Search className="absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary" />
            </div>
            <button 
              className="md:hidden flex p-2 text-secondary hover:text-primary"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden sticky top-14 z-40 w-full border-b border-border bg-surface shadow-lg"
            style={{ maxHeight: 'calc(100dvh - 56px)', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
          >
            <div className="flex flex-col p-4 gap-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Buscar..."
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={handleSearch}
                  className="w-full h-10 rounded-md border border-border bg-background pl-4 pr-10 text-sm focus:border-primary focus:outline-none"
                />
                <button
                  onClick={() => {
                    if (searchValue.trim()) {
                      navigate(`/search?q=${encodeURIComponent(searchValue.trim())}`);
                      setSearchValue('');
                      setIsMobileMenuOpen(false);
                    }
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-secondary p-1"
                >
                  <Search className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-2 font-medium">
                <Link to="/" onClick={(e) => { handleLinkClick(e, '/'); setIsMobileMenuOpen(false); }} className={`px-2 py-2 rounded-md hover:text-primary ${location.pathname === '/' ? 'text-primary bg-primary/10' : 'hover:bg-surface-container'}`}>
                  Início
                </Link>
                <Link to="/all" onClick={(e) => { handleLinkClick(e, '/all'); setIsMobileMenuOpen(false); }} className={`px-2 py-2 rounded-md hover:text-primary ${location.pathname === '/all' ? 'text-primary bg-primary/10' : 'hover:bg-surface-container'}`}>
                  Todas as Notícias
                </Link>
                <Link to="/latest" onClick={(e) => { handleLinkClick(e, '/latest'); setIsMobileMenuOpen(false); }} className={`px-2 py-2 rounded-md hover:text-primary ${location.pathname === '/latest' ? 'text-primary bg-primary/10' : 'hover:bg-surface-container'}`}>
                  Recentes
                </Link>
                <div className="px-2 py-2 text-secondary font-bold text-xs uppercase tracking-wider mt-2 border-t border-border pt-4">
                  Conteúdos
                </div>
                {categories.filter(c => c.showInSidebar).sort((a,b) => a.order - b.order).map(cat => (
                  <Link 
                    key={cat.id} 
                    to={`/category/${cat.slug}`} 
                    onClick={(e) => { handleLinkClick(e, `/category/${cat.slug}`); setIsMobileMenuOpen(false); }}
                    className={`px-2 py-2 rounded-md hover:text-primary pl-4 text-sm ${location.pathname === `/category/${cat.slug}` ? 'text-primary bg-primary/10' : 'hover:bg-surface-container'}`}
                  >
                    {cat.name}
                  </Link>
                ))}
                <div className="border-t border-border mt-2 pt-2"></div>
                <Link to="/about" onClick={(e) => { handleLinkClick(e, '/about'); setIsMobileMenuOpen(false); }} className={`px-2 py-2 rounded-md hover:text-primary ${location.pathname === '/about' ? 'text-primary bg-primary/10' : 'hover:bg-surface-container'}`}>
                  Sobre
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
