import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatBRL } from '../lib/format';
import { Product } from '../types/store';

interface CommandSearchModalProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

const POPULAR_INSPIRATIONS = ['Good Girl', 'Lily', 'Althair', 'Erba Pura', 'Yara', 'Le Male'];

/**
 * Origin UI & shadcn-inspired accessible Command Search Palette (Ctrl+K / Cmd+K)
 * matching both Belle Fragrances titles and original international inspirations.
 */
export function CommandSearchModal({
  isOpen,
  products,
  onClose,
  onSelectProduct,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = products.filter((p) => p.active);
    if (!q) return active.slice(0, 8);
    return active
      .filter((p) =>
        [
          p.name,
          p.inspiration,
          p.olfactoryFamily,
          p.line,
          ...p.notesTop,
          ...p.notesHeart,
          ...p.notesBase,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 8);
  }, [products, query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(Math.max(0, results.length - 1), i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectProduct(results[activeIndex]);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, results, activeIndex, onClose, onSelectProduct]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161412]/70 backdrop-blur-sm flex items-start justify-center p-4 pt-16 md:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida por inspiração olfativa"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#1A1815]">
          <Search className="w-4 h-4 text-[#B88A3B] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Digite um perfume original (ex: Good Girl, Lily, Althair) ou nota..."
            className="flex-1 bg-transparent text-sm text-[#161412] dark:text-[#F6F1E7] placeholder:text-[#5C5346]/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca rápida"
            className="p-1.5 rounded-full text-[#5C5346] hover:text-[#161412] hover:bg-[#F2ECE1] dark:text-[#B6AA99] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-[#F2ECE1]/60 dark:bg-[#1A1815]/60 border-b border-[#E5DEC9] dark:border-[#2F2A24] flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[#5C5346] dark:text-[#B6AA99]">Buscas populares:</span>
          {POPULAR_INSPIRATIONS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setQuery(term);
                setActiveIndex(0);
              }}
              className="text-[#0E3B2C] dark:text-[#D1A654] hover:underline underline-offset-4 cursor-pointer"
            >
              {term}
            </button>
          ))}
        </div>

        <div className="max-h-[380px] overflow-y-auto divide-y divide-[#E5DEC9]/60 dark:divide-[#2F2A24]">
          {results.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#5C5346] dark:text-[#B6AA99]">
              Nenhuma fragrância correspondente para “{query}”.
            </div>
          ) : (
            results.map((product, idx) => (
              <button
                key={product.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  onSelectProduct(product);
                  onClose();
                }}
                className={`w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                  idx === activeIndex
                    ? 'bg-[#F2ECE1] dark:bg-[#221F1B]'
                    : 'hover:bg-[#F2ECE1]/50 dark:hover:bg-[#1A1815]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover bg-[#F2ECE1] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-serif-display text-base font-semibold text-[#161412] dark:text-[#F6F1E7] truncate">
                        {product.name}
                      </span>
                      <span className="text-xs text-[#5C5346] dark:text-[#B6AA99]">
                        · {product.line}
                      </span>
                    </div>
                    <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] truncate">
                      Inspiração: {product.inspiration} · {product.olfactoryFamily}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-num text-sm font-medium text-[#0E3B2C] dark:text-[#D1A654]">
                    {formatBRL(product.price)}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#5C5346]" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
