import { ArrowUpRight, Eye, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { formatBRL, formatInstallment } from '../lib/format';
import { Product } from '../types/store';
import { SpotlightCard } from './ui/LuxuryPrimitives';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({ product, onSelect, onAddToCart }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const secondaryImage =
    product.gallery && product.gallery.length > 1 && product.gallery[1] !== product.imageUrl
      ? product.gallery[1]
      : null;

  const signatureNotes = [
    product.notesTop?.[0],
    product.notesHeart?.[0],
    product.notesBase?.[0],
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <SpotlightCard className="gsap-product-card group relative flex flex-col w-full min-w-0 rounded-2xl overflow-hidden bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#B88A3B]/70 dark:hover:border-[#D1A654]/60 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:shadow-[0_28px_54px_-24px_rgba(14,59,44,0.22)]">
      {/* Editorial Portrait Studio Frame */}
      <div
        onClick={() => onSelect(product)}
        className="relative aspect-[10/11] w-full overflow-hidden bg-[#F2ECE1] dark:bg-[#221F1B] cursor-pointer"
      >
        {!imgFailed ? (
          <>
            <img
              src={product.imageUrl}
              alt={`${product.name} — ${product.inspiration} | Jack Cosméticos`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06] ${
                secondaryImage ? 'group-hover:opacity-0' : ''
              }`}
            />
            {secondaryImage && (
              <img
                src={secondaryImage}
                alt={`${product.name} — Detalhe`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-0 scale-[1.04] group-hover:opacity-100 group-hover:scale-100 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
              />
            )}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F2ECE1] to-[#E5DEC9] dark:from-[#221F1B] dark:to-[#161412]">
            <span className="font-serif-display text-2xl text-[#0E3B2C] dark:text-[#D1A654]">
              {product.name}
            </span>
            <span className="mt-1 text-xs text-[#5C5346] dark:text-[#B6AA99]">
              {product.volume}
            </span>
          </div>
        )}

        {/* Measured dark vignette on bottom edge for button contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#11100E]/65 via-[#11100E]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        />

        {/* Subtle Inner Framing Line on Hover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-xl border border-[#FAF8F4]/0 group-hover:border-[#FAF8F4]/30 transition-colors duration-500"
        />

        {/* Quick Actions Slide-Up Dock on Hover (Desktop) */}
        <div className="hidden md:flex items-center gap-2 absolute inset-x-4 bottom-4 z-20 opacity-0 translate-y-3 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(product);
            }}
            className="flex-1 py-2.5 px-5 rounded-full text-xs font-medium tracking-wide bg-[#0E3B2C] hover:bg-[#134D3A] text-[#FAF8F4] border border-[#B88A3B]/45 flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shadow-lg"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{product.stock > 0 ? 'Adicionar à Sacola' : 'Esgotado'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(product);
            }}
            aria-label={`Ver detalhes de ${product.name}`}
            className="p-2.5 rounded-full bg-[#FAF8F4] text-[#161412] hover:bg-[#E3BC73] transition-colors cursor-pointer shadow-lg"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product Editorial Details */}
      <div className="relative z-20 flex-1 min-w-0 p-5 md:p-6 flex flex-col justify-between gap-4">
        <div className="space-y-2 min-w-0 cursor-pointer" onClick={() => onSelect(product)}>
          {/* Zero-pill clean metadata with typographic separator */}
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.16em] text-[#5C5346] dark:text-[#B6AA99]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span>{product.line}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate font-medium text-[#0E3B2C] dark:text-[#D1A654]">
                {product.inspiration}
              </span>
            </div>
            {(product.isNew || product.bestseller) && (
              <span className="font-medium text-[#B88A3B] dark:text-[#D1A654] shrink-0">
                {product.isNew ? 'Novidade' : 'Destaque'}
              </span>
            )}
          </div>

          <h3 className="font-serif-display text-[25px] font-semibold text-[#161412] dark:text-[#F6F1E7] leading-tight group-hover:text-[#0E3B2C] dark:group-hover:text-[#D1A654] transition-colors">
            {product.name}
          </h3>

          <p className="text-[13px] text-[#5C5346] dark:text-[#B6AA99] line-clamp-2 leading-relaxed">
            {product.description}
          </p>

          {signatureNotes && (
            <p className="pt-1 font-editorial-italic text-[13px] text-[#0E3B2C]/90 dark:text-[#D1A654]/90 truncate">
              {signatureNotes}
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-[#E5DEC9]/80 dark:border-[#2F2A24] flex items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-[17px] font-medium text-[#161412] dark:text-[#F6F1E7]">
                {formatBRL(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="font-mono-num text-xs line-through text-[#5C5346]/65 dark:text-[#B6AA99]/55">
                  {formatBRL(product.compareAtPrice)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5C5346] dark:text-[#B6AA99] font-mono-num mt-0.5">
              {formatInstallment(product.price)} · {product.volume}
            </p>
          </div>

          <button
            type="button"
            onClick={() => (product.stock > 0 ? onAddToCart(product) : onSelect(product))}
            className="md:hidden px-4 py-2 rounded-full text-xs font-medium bg-[#0E3B2C] text-[#FAF8F4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {product.stock > 0 ? 'Adicionar' : 'Detalhes'}
          </button>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E5DEC9] dark:border-[#2F2A24] text-xs font-medium text-[#0E3B2C] dark:text-[#D1A654] hover:border-[#B88A3B] hover:bg-[#FAF8F4] dark:hover:bg-[#221F1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Explorar Notas</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </SpotlightCard>
  );
}
