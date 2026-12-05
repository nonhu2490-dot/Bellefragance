import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { BRAND_LOGO_URL } from '../data/catalog';

interface NavbarProps {
  brandName: string;
  cartCount: number;
  onNavigate: (section: 'home' | 'colecao' | 'feminina' | 'masculina' | 'sobre' | 'contato' | 'diario') => void;
  onOpenCart: () => void;
}

export function Navbar({ brandName, cartCount, onNavigate, onOpenCart }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const handleLink = (target: 'home' | 'colecao' | 'feminina' | 'masculina' | 'sobre' | 'contato') => {
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF8F4]/95 dark:bg-[#11100E]/95 backdrop-blur-md border-b border-[#E5DEC9] dark:border-[#2F2A24] transition-colors duration-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-[76px] sm:h-[82px] flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Transparent Brand Logo */}
        <button
          type="button"
          onClick={() => handleLink('home')}
          aria-label={brandName}
          className="inline-flex items-center bg-transparent shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88A3B] rounded-lg"
        >
          {!logoError ? (
            <img
              src={BRAND_LOGO_URL}
              alt={brandName}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-14 sm:h-16 w-auto max-w-[190px] sm:max-w-[220px] object-contain bg-transparent select-none drop-shadow-[0_1px_2px_rgba(22,20,18,0.16)] dark:drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] transition-transform duration-200 hover:scale-[1.02]"
            />
          ) : (
            <span className="font-serif-display text-xl sm:text-2xl md:text-[26px] font-semibold tracking-[0.03em] text-[#161412] dark:text-[#F6F1E7] whitespace-nowrap">
              {brandName}
            </span>
          )}
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5346] dark:text-[#B6AA99]">
          <button
            type="button"
            onClick={() => handleLink('colecao')}
            className="hover:text-[#161412] dark:hover:text-[#F6F1E7] hover:underline underline-offset-8 decoration-[#B88A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Coleção
          </button>
          <button
            type="button"
            onClick={() => handleLink('feminina')}
            className="hover:text-[#161412] dark:hover:text-[#F6F1E7] hover:underline underline-offset-8 decoration-[#B88A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Feminina
          </button>
          <button
            type="button"
            onClick={() => handleLink('masculina')}
            className="hover:text-[#161412] dark:hover:text-[#F6F1E7] hover:underline underline-offset-8 decoration-[#B88A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Masculina
          </button>
          <button
            type="button"
            onClick={() => handleLink('sobre')}
            className="hover:text-[#161412] dark:hover:text-[#F6F1E7] hover:underline underline-offset-8 decoration-[#B88A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sobre
          </button>
          <button
            type="button"
            onClick={() => handleLink('contato')}
            className="hover:text-[#161412] dark:hover:text-[#F6F1E7] hover:underline underline-offset-8 decoration-[#B88A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Contato
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full text-xs font-medium tracking-wide bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] dark:bg-[#175C45] dark:hover:bg-[#1E7558] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Sacola</span>
            <span className="font-mono-num">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            className="md:hidden p-2.5 rounded-full text-[#161412] dark:text-[#F6F1E7] border border-[#E5DEC9] dark:border-[#2F2A24] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E] px-6 py-5 space-y-3">
          {(
            [
              ['colecao', 'Coleção Completa'],
              ['feminina', 'Linha Feminina'],
              ['masculina', 'Linha Masculina'],
              ['sobre', 'Sobre a Belle'],
              ['contato', 'Contato'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleLink(key)}
              className="block w-full text-left py-2 text-sm font-medium text-[#161412] dark:text-[#F6F1E7] border-b border-[#E5DEC9]/60 dark:border-[#2F2A24]"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
