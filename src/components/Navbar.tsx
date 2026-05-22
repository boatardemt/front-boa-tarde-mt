import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, Menu, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useCategories } from '../lib/store';

export default function Navbar() {
  const [searchValue, setSearchValue] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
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

  // Shrink mobile header on scroll
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
        <div className={`relative mx-auto flex w-full max-w-[1600px] items-center justify-between px-4 md:px-6 transition-all duration-300 md:h-20 ${isScrolled ? 'h-14' : 'h-16'}`}>
          {/* Mobile: hamburger on left | Desktop: logo + nav on left */}
          <div className="flex items-center gap-6 md:gap-8">
            <button
              className="md:hidden flex p-2 text-secondary hover:text-primary"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <Link to="/" className="hidden md:flex items-center gap-3" onClick={(e) => { handleLinkClick(e, '/'); setIsMobileMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              <img src={`${import.meta.env.VITE_DEFAULT_IMAGE ?? 'https://images.boatardemt.com/3bb695ad-c6fb-4be3-9613-6604118a2da3.webp'}?w=112`} alt="Boa Tarde MT" width={56} height={56} className="object-contain w-14 h-14" />
              <div className="flex flex-col leading-tight">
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

          {/* Mobile: new logo centered absolutely */}
          <Link
            to="/"
            className="md:hidden absolute left-1/2 -translate-x-1/2 flex items-center"
            onClick={(e) => { handleLinkClick(e, '/'); setIsMobileMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          >
            <img
              src="https://images.boatardemt.com/7f6526a6-682a-4f4f-b98f-1e3ff915b098.webp?w=320"
              alt="Boa Tarde MT"
              width={320}
              height={68}
              className={`object-contain w-auto transition-all duration-300 ${isScrolled ? 'h-13' : 'h-17'}`}
            />
          </Link>

          {/* Right side */}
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
            {/* Spacer to balance hamburger on mobile */}
            <div className="md:hidden w-10 h-10" />
          </div>
        </div>
      </header>

      {isMobileMenuOpen && (
          <div
            className={`md:hidden sticky z-40 w-full border-b border-border bg-surface shadow-lg menu-enter ${isScrolled ? 'top-14' : 'top-16'}`}
            style={{ maxHeight: isScrolled ? 'calc(100dvh - 56px)' : 'calc(100dvh - 64px)', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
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
          </div>
        )}
    </>
  );
}
